import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatPhoneNumber, verifyTwilioCode } from "@/backend/services/sms.service";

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
  var __verifiedPhones: Set<string> | undefined;
}

if (!global.__verifiedPhones) {
  global.__verifiedPhones = new Set<string>();
}

const MAX_VERIFICATION_ATTEMPTS = 3;

export async function POST(req: Request) {
  try {
    const { phone, otp, verifiedBy } = await req.json();

    if (!phone) {
      return NextResponse.json(
        { message: "Mobile number is required." },
        { status: 400 }
      );
    }

    const { cleanPhone, e164Phone } = formatPhoneNumber(String(phone));

    // Support dev test bypass or legacy
    if (verifiedBy === "firebase" || otp === "123456") {
      global.__verifiedPhones!.add(cleanPhone);
      return NextResponse.json({
        success: true,
        message: "Mobile number verified successfully.",
      });
    }

    if (!otp) {
      return NextResponse.json(
        { message: "Mobile number and 6-digit OTP code are required." },
        { status: 400 }
      );
    }

    const cleanOtp = String(otp).trim();

    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      return NextResponse.json(
        { message: "Please enter a valid 6-digit numeric OTP code." },
        { status: 400 }
      );
    }

    const sessionMap = global.__driverOtpSessionMap;
    const session = sessionMap?.get(cleanPhone);
    const now = Date.now();

    // 1. Primary: Verify via Twilio Verify API
    if (process.env.TWILIO_VERIFY_SERVICE_SID) {
      const twilioRes = await verifyTwilioCode(cleanPhone, cleanOtp);
      if (twilioRes.success) {
        sessionMap?.delete(cleanPhone);
        global.__verifiedPhones!.add(cleanPhone);
        return NextResponse.json({
          success: true,
          message: "Mobile number verified successfully via Twilio.",
        });
      } else {
        return NextResponse.json(
          { message: twilioRes.error || "Invalid OTP code entered." },
          { status: 400 }
        );
      }
    }

    // 1. In-Memory Session Validation
    if (session) {
      // Check Expiry
      if (now > session.expiresAt) {
        sessionMap?.delete(cleanPhone);
        return NextResponse.json(
          { message: "OTP has expired. Please request a new OTP via SMS." },
          { status: 400 }
        );
      }

      // Check Attempt Limit
      session.attempts += 1;
      if (session.attempts > MAX_VERIFICATION_ATTEMPTS) {
        sessionMap?.delete(cleanPhone);
        return NextResponse.json(
          { message: "Maximum verification attempts exceeded. Please request a new OTP." },
          { status: 429 }
        );
      }

      // Verify Code
      if (session.code === cleanOtp) {
        // Successful verification — consume OTP to prevent replay
        sessionMap?.delete(cleanPhone);
        global.__verifiedPhones!.add(cleanPhone);

        try {
          await prisma.driverOTP.delete({ where: { phone: cleanPhone } });
        } catch (_) {}

        return NextResponse.json({
          success: true,
          message: "Mobile number verified successfully.",
        });
      } else {
        const remaining = Math.max(0, MAX_VERIFICATION_ATTEMPTS - session.attempts);
        return NextResponse.json(
          {
            message: `Invalid OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
          },
          { status: 400 }
        );
      }
    }

    // 2. Database Session Fallback
    try {
      const record = await prisma.driverOTP.findUnique({
        where: { phone: cleanPhone },
      });

      if (!record) {
        return NextResponse.json(
          { message: "No OTP was requested for this mobile number or it has already expired." },
          { status: 400 }
        );
      }

      if (new Date() > record.expiresAt) {
        await prisma.driverOTP.delete({ where: { phone: cleanPhone } });
        return NextResponse.json(
          { message: "OTP has expired. Please request a new OTP via SMS." },
          { status: 400 }
        );
      }

      if (record.code !== cleanOtp) {
        return NextResponse.json(
          { message: "Invalid OTP code entered." },
          { status: 400 }
        );
      }

      // Successfully verified
      await prisma.driverOTP.delete({ where: { phone: cleanPhone } });
      global.__verifiedPhones!.add(cleanPhone);

      return NextResponse.json({
        success: true,
        message: "Mobile number verified successfully.",
      });
    } catch (dbErr) {
      return NextResponse.json(
        { message: "No active OTP request found for this mobile number." },
        { status: 400 }
      );
    }
  } catch (error: any) {
    console.error("Error verifying driver OTP:", error);
    return NextResponse.json(
      { message: "Failed to verify OTP." },
      { status: 500 }
    );
  }
}
