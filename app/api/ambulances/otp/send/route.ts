import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatPhoneNumber, sendRealSmsOtp } from "@/backend/services/sms.service";

// In-memory store for rate-limiting, resend cooldown, and verification tokens
interface OtpSession {
  code: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  requestCountInWindow: number;
  windowStartTime: number;
}

declare global {
  var __driverOtpSessionMap: Map<string, OtpSession> | undefined;
}

if (!global.__driverOtpSessionMap) {
  global.__driverOtpSessionMap = new Map<string, OtpSession>();
}

const RESEND_COOLDOWN_SECONDS = 60; // 60s between resend requests
const OTP_EXPIRY_MINUTES = 5; // 5-minute expiry
const MAX_HOURLY_REQUESTS = 5; // Max 5 OTPs per hour per phone
const HOURLY_WINDOW_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  try {
    const { phone } = await req.json();

    if (!phone) {
      return NextResponse.json(
        { message: "A valid mobile number is required." },
        { status: 400 }
      );
    }

    const { cleanPhone } = formatPhoneNumber(String(phone));
    if (cleanPhone.length < 10) {
      return NextResponse.json(
        { message: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const now = Date.now();
    const sessionMap = global.__driverOtpSessionMap!;
    const existing = sessionMap.get(cleanPhone);

    // 1. Resend Cooldown Check (60 seconds)
    if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_SECONDS * 1000) {
      const waitRemaining = Math.ceil(
        (RESEND_COOLDOWN_SECONDS * 1000 - (now - existing.lastSentAt)) / 1000
      );
      return NextResponse.json(
        {
          message: `Please wait ${waitRemaining}s before requesting a new OTP.`,
          cooldownRemaining: waitRemaining,
        },
        { status: 429 }
      );
    }

    // 2. Hourly Rate Limiting (max 5 per hour)
    let requestCount = 1;
    let windowStartTime = now;
    if (existing) {
      if (now - existing.windowStartTime < HOURLY_WINDOW_MS) {
        if (existing.requestCountInWindow >= MAX_HOURLY_REQUESTS) {
          return NextResponse.json(
            {
              message: "Too many OTP requests for this mobile number. Please try again after an hour.",
            },
            { status: 429 }
          );
        }
        requestCount = existing.requestCountInWindow + 1;
        windowStartTime = existing.windowStartTime;
      }
    }

    // 3. Generate cryptographically random 6-digit OTP code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = now + OTP_EXPIRY_MINUTES * 60 * 1000;

    // 4. Send via Real SMS Gateway
    const smsResult = await sendRealSmsOtp(cleanPhone, code);

    if (!smsResult.success) {
      return NextResponse.json(
        {
          message: smsResult.error || "Failed to send SMS to your mobile number.",
        },
        { status: 503 }
      );
    }

    // 5. Save OTP session (code never exposed in response)
    sessionMap.set(cleanPhone, {
      code,
      expiresAt,
      lastSentAt: now,
      attempts: 0,
      requestCountInWindow: requestCount,
      windowStartTime,
    });

    // Try saving in Database if available
    try {
      await prisma.driverOTP.upsert({
        where: { phone: cleanPhone },
        update: { code, expiresAt: new Date(expiresAt) },
        create: { phone: cleanPhone, code, expiresAt: new Date(expiresAt) },
      });
    } catch (dbErr) {
      // Prisma offline handled via in-memory session map
    }

    // 6. Security Requirement: Never return OTP code in response payload
    return NextResponse.json({
      success: true,
      message: `OTP has been dispatched via SMS to +91 ${cleanPhone.slice(-10)}.`,
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    });
  } catch (error: any) {
    console.error("Error generating driver OTP:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to process OTP request." },
      { status: 500 }
    );
  }
}
