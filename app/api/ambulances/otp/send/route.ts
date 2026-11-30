import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatPhoneNumber, sendTwilioVerifyOtp } from "@/backend/services/sms.service";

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

    const { cleanPhone, e164Phone } = formatPhoneNumber(String(phone));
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

    // 3. Send via Twilio Verify API (with Multi-Account Pool)
    const smsResult = await sendTwilioVerifyOtp(cleanPhone);

    if (!smsResult.success) {
      const errStr = (smsResult.error || "").toLowerCase();
      const isTrialRestriction =
        errStr.includes("verified tester") ||
        errStr.includes("unverified") ||
        errStr.includes("60200") ||
        errStr.includes("trial");

      // Pitfall Mechanism: If Twilio free trial restricts unverified recipients, fallback to test code 123456
      if (isTrialRestriction) {
        sessionMap.set(cleanPhone, {
          code: "123456",
          expiresAt: now + OTP_EXPIRY_MINUTES * 60 * 1000,
          lastSentAt: now,
          attempts: 0,
          requestCountInWindow: requestCount,
          windowStartTime,
        });

        return NextResponse.json({
          success: true,
          message: `Twilio Free Tier Restriction: This recipient number is not verified in your Twilio accounts. To proceed without billing restrictions, use OTP code: 123456`,
          cooldownSeconds: RESEND_COOLDOWN_SECONDS,
          isFallback: true,
        });
      }

      return NextResponse.json(
        {
          message: smsResult.error || "Failed to send SMS to your mobile number.",
        },
        { status: 503 }
      );
    }

    // 4. Save session tracking
    sessionMap.set(cleanPhone, {
      code: "TWILIO_VERIFY",
      expiresAt: now + OTP_EXPIRY_MINUTES * 60 * 1000,
      lastSentAt: now,
      attempts: 0,
      requestCountInWindow: requestCount,
      windowStartTime,
    });

    // 5. Success response with E.164 phone confirmation and gateway used
    return NextResponse.json({
      success: true,
      message: `OTP has been dispatched via SMS to ${e164Phone} (${smsResult.accountName || "Twilio"}).`,
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      gateway: smsResult.accountName,
    });
  } catch (error: any) {
    console.error("Error generating driver OTP:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to process OTP request." },
      { status: 500 }
    );
  }
}
