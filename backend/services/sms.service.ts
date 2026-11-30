/**
 * SMS Gateway & Phone Verification Service
 * Powered by Twilio Verify API (Primary)
 * Automatically converts 10-digit Indian numbers to E.164 (+91XXXXXXXXXX)
 */

export interface SendSmsResult {
  success: boolean;
  message?: string;
  error?: string;
}

export interface VerifySmsResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Format phone number to clean national 10-digit format and international E.164 format (+91XXXXXXXXXX)
 */
export function formatPhoneNumber(phone: string): { cleanPhone: string; internationalPhone: string; e164Phone: string } {
  const digits = String(phone || "").replace(/[^0-9]/g, "");

  // Standard 10-digit Indian number
  if (digits.length === 10) {
    return {
      cleanPhone: digits,
      internationalPhone: `91${digits}`,
      e164Phone: `+91${digits}`,
    };
  }

  // Starts with 91 and has 12 digits
  if (digits.length === 12 && digits.startsWith("91")) {
    const clean = digits.slice(2);
    return {
      cleanPhone: clean,
      internationalPhone: digits,
      e164Phone: `+${digits}`,
    };
  }

  // Starts with 0 and has 11 digits
  if (digits.length === 11 && digits.startsWith("0")) {
    const clean = digits.slice(1);
    return {
      cleanPhone: clean,
      internationalPhone: `91${clean}`,
      e164Phone: `+91${clean}`,
    };
  }

  // Default fallback: take last 10 digits as Indian number
  const tenDigits = digits.slice(-10);
  return {
    cleanPhone: tenDigits,
    internationalPhone: `91${tenDigits}`,
    e164Phone: `+91${tenDigits}`,
  };
}

/**
 * Sends a real SMS OTP using Twilio Verify API
 */
export async function sendTwilioVerifyOtp(rawPhone: string): Promise<SendSmsResult> {
  const { cleanPhone, e164Phone } = formatPhoneNumber(rawPhone);

  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioVerifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;

  if (!twilioSid || !twilioToken || !twilioVerifyServiceSid) {
    return {
      success: false,
      error: "Twilio Verify is not configured in .env. Please check TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VERIFY_SERVICE_SID.",
    };
  }

  try {
    const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/Verifications`;
    const basicAuth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");

    const bodyParams = new URLSearchParams();
    bodyParams.set("To", e164Phone);
    bodyParams.set("Channel", "sms");

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: bodyParams.toString(),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data.status === "failed") {
      console.error("[Twilio Verify Send Error]", data);
      return {
        success: false,
        error: data.message || `Twilio Verify error code ${data.code || ""}.`,
      };
    }

    return {
      success: true,
      message: `OTP sent via SMS to ${e164Phone}.`,
    };
  } catch (err: any) {
    console.error("[Twilio Verify Send Exception]", err);
    return {
      success: false,
      error: `Twilio network error: ${err.message}`,
    };
  }
}

/**
 * Verifies code via Twilio Verify API
 */
export async function verifyTwilioCode(rawPhone: string, code: string): Promise<VerifySmsResult> {
  const { e164Phone } = formatPhoneNumber(rawPhone);

  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioVerifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;

  if (!twilioSid || !twilioToken || !twilioVerifyServiceSid) {
    return {
      success: false,
      error: "Twilio Verify service is not configured in .env.",
    };
  }

  try {
    const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/VerificationCheck`;
    const basicAuth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");

    const bodyParams = new URLSearchParams();
    bodyParams.set("To", e164Phone);
    bodyParams.set("Code", code.trim());

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: bodyParams.toString(),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data.status !== "approved") {
      console.warn("[Twilio Verify Check Result]", data);
      return {
        success: false,
        error: "Invalid or expired OTP code entered. Please check your SMS and try again.",
      };
    }

    return {
      success: true,
      message: "Mobile number verified successfully via Twilio.",
    };
  } catch (err: any) {
    console.error("[Twilio Verify Check Exception]", err);
    return {
      success: false,
      error: `Twilio verification error: ${err.message}`,
    };
  }
}

/**
 * Dispatches an SMS OTP (alias using Twilio Verify)
 */
export async function sendRealSmsOtp(
  rawPhone: string,
  _otpCode?: string
): Promise<SendSmsResult> {
  return sendTwilioVerifyOtp(rawPhone);
}
