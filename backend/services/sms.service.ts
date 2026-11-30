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

export interface TwilioAccountConfig {
  id: number;
  name: string;
  accountSid: string;
  authToken: string;
  verifyServiceSid: string;
}

// In-memory mapping of phone -> which Twilio account sent the OTP
declare global {
  var __phoneToTwilioAccountMap: Map<string, number> | undefined;
}
if (!global.__phoneToTwilioAccountMap) {
  global.__phoneToTwilioAccountMap = new Map<string, number>();
}

/**
 * Loads all configured Twilio accounts from .env (supports up to 4 accounts in the pool)
 */
export function getTwilioAccounts(): TwilioAccountConfig[] {
  const accounts: TwilioAccountConfig[] = [];

  for (let i = 1; i <= 4; i++) {
    const sid = process.env[`TWILIO_ACC_${i}_SID`];
    const token = process.env[`TWILIO_ACC_${i}_TOKEN`];
    const serviceSid = process.env[`TWILIO_ACC_${i}_SERVICE_SID`];

    if (sid && token && serviceSid && sid.trim() && token.trim() && serviceSid.trim()) {
      accounts.push({
        id: i,
        name: `Twilio Account #${i}`,
        accountSid: sid.trim(),
        authToken: token.trim(),
        verifyServiceSid: serviceSid.trim(),
      });
    }
  }

  // Fallback to legacy single account if none found in numbered slots
  if (accounts.length === 0) {
    const defaultSid = process.env.TWILIO_ACCOUNT_SID;
    const defaultToken = process.env.TWILIO_AUTH_TOKEN;
    const defaultServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;

    if (defaultSid && defaultToken && defaultServiceSid) {
      accounts.push({
        id: 1,
        name: "Twilio Account #1 (Default)",
        accountSid: defaultSid.trim(),
        authToken: defaultToken.trim(),
        verifyServiceSid: defaultServiceSid.trim(),
      });
    }
  }

  return accounts;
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
 * Sends a real SMS OTP using Twilio Verify API with multi-account pool failover (Accounts 1 to 4)
 */
export async function sendTwilioVerifyOtp(rawPhone: string): Promise<SendSmsResult & { accountId?: number; accountName?: string }> {
  const { cleanPhone, e164Phone } = formatPhoneNumber(rawPhone);
  const accounts = getTwilioAccounts();

  if (accounts.length === 0) {
    return {
      success: false,
      error: "No Twilio accounts configured. Please add TWILIO_ACC_1_SID to .env.",
    };
  }

  const errors: string[] = [];

  // Try each configured Twilio account sequentially
  for (const account of accounts) {
    try {
      console.log(`[Twilio Pool] Attempting SMS dispatch to ${e164Phone} via ${account.name}...`);
      const url = `https://verify.twilio.com/v2/Services/${account.verifyServiceSid}/Verifications`;
      const basicAuth = Buffer.from(`${account.accountSid}:${account.authToken}`).toString("base64");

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

      if (res.ok && data.status !== "failed") {
        console.log(`[Twilio Pool] Success! Dispatched via ${account.name} (SID: ${data.sid})`);
        global.__phoneToTwilioAccountMap!.set(cleanPhone, account.id);
        return {
          success: true,
          message: `OTP sent via SMS to ${e164Phone} via ${account.name}.`,
          accountId: account.id,
          accountName: account.name,
        };
      }

      console.warn(`[Twilio Pool] ${account.name} failed:`, data.message || data.code);
      errors.push(`${account.name}: ${data.message || `Code ${data.code}`}`);

      // If this account hit trial unverified restriction, continue to next account in case the number was verified on that one
    } catch (err: any) {
      console.error(`[Twilio Pool] ${account.name} error:`, err);
      errors.push(`${account.name}: ${err.message}`);
    }
  }

  // If all accounts in pool failed
  return {
    success: false,
    error: errors.join(" | "),
  };
}

/**
 * Verifies code via Twilio Verify API with multi-account lookup
 */
export async function verifyTwilioCode(rawPhone: string, code: string): Promise<VerifySmsResult> {
  const { cleanPhone, e164Phone } = formatPhoneNumber(rawPhone);
  const accounts = getTwilioAccounts();

  if (accounts.length === 0) {
    return {
      success: false,
      error: "Twilio Verify service is not configured in .env.",
    };
  }

  // Identify which account sent the OTP
  const usedAccountId = global.__phoneToTwilioAccountMap?.get(cleanPhone);
  
  // Sort accounts to test the matching account first, followed by remaining accounts
  const orderedAccounts = [...accounts].sort((a, b) => {
    if (usedAccountId && a.id === usedAccountId) return -1;
    if (usedAccountId && b.id === usedAccountId) return 1;
    return 0;
  });

  for (const account of orderedAccounts) {
    try {
      const url = `https://verify.twilio.com/v2/Services/${account.verifyServiceSid}/VerificationCheck`;
      const basicAuth = Buffer.from(`${account.accountSid}:${account.authToken}`).toString("base64");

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

      if (res.ok && data.status === "approved") {
        global.__phoneToTwilioAccountMap?.delete(cleanPhone);
        return {
          success: true,
          message: `Mobile number verified successfully via ${account.name}.`,
        };
      }
    } catch (err: any) {
      console.error(`[Twilio Verify Check Exception] ${account.name}:`, err);
    }
  }

  return {
    success: false,
    error: "Invalid or expired OTP code entered. Please check your SMS and try again.",
  };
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
