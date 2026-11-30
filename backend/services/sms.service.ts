/**
 * SMS Gateway & Phone Verification Service
 * Supports Firebase Phone Authentication (Primary)
 * and optional Indian SMS gateways (MSG91 / Fast2SMS).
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
 * Format phone number to clean national format and international E.164 format (+91XXXXXXXXXX)
 */
export function formatPhoneNumber(phone: string): { cleanPhone: string; internationalPhone: string; e164Phone: string } {
  let digits = phone.replace(/[^0-9]/g, "");

  // Standard 10-digit Indian number without country code
  if (digits.length === 10) {
    return {
      cleanPhone: digits,
      internationalPhone: `91${digits}`,
      e164Phone: `+91${digits}`,
    };
  }

  // Starts with 91 and has 12 digits
  if (digits.length === 12 && digits.startsWith("91")) {
    return {
      cleanPhone: digits.slice(2),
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

  return {
    cleanPhone: digits,
    internationalPhone: digits,
    e164Phone: digits.startsWith("+") ? digits : `+${digits}`,
  };
}

/**
 * Dispatches an SMS OTP via configured SMS Gateway
 */
export async function sendRealSmsOtp(
  rawPhone: string,
  otpCode: string
): Promise<SendSmsResult> {
  const { cleanPhone, internationalPhone } = formatPhoneNumber(rawPhone);

  const msg91AuthKey = process.env.MSG91_AUTH_KEY;
  const msg91TemplateId = process.env.MSG91_TEMPLATE_ID;
  const fast2SmsApiKey = process.env.FAST2SMS_API_KEY;

  // 1. MSG91 Official OTP API
  if (msg91AuthKey) {
    try {
      const url = new URL("https://control.msg91.com/api/v5/otp");
      url.searchParams.set("template_id", msg91TemplateId || "");
      url.searchParams.set("mobile", internationalPhone);
      url.searchParams.set("otp", otpCode);
      url.searchParams.set("otp_expiry", "5");

      const res = await fetch(url.toString(), {
        method: "POST",
        headers: {
          authkey: msg91AuthKey,
          "Content-Type": "application/json",
        },
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.type === "error") {
        return {
          success: false,
          error: data.message || "MSG91 rejected SMS request.",
        };
      }

      return {
        success: true,
        message: "SMS sent successfully via MSG91.",
      };
    } catch (err: any) {
      return {
        success: false,
        error: `Failed to contact MSG91: ${err.message}`,
      };
    }
  }

  // 2. Fast2SMS Transactional SMS
  if (fast2SmsApiKey) {
    try {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          variables_values: otpCode,
          route: "otp",
          numbers: cleanPhone,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.return === false || data.status_code === 996 || data.status_code === 999) {
        const errorMsg = Array.isArray(data.message) ? data.message[0] : (data.message || "Fast2SMS rejected SMS request.");
        return {
          success: false,
          error: `Fast2SMS: ${errorMsg}`,
        };
      }

      return {
        success: true,
        message: "SMS sent successfully via Fast2SMS.",
      };
    } catch (err: any) {
      return {
        success: false,
        error: `Fast2SMS network error: ${err.message}`,
      };
    }
  }

  return {
    success: false,
    error:
      "Mobile OTP verification is powered by Firebase Phone Authentication. Please use Firebase Phone Auth on the register page.",
  };
}
