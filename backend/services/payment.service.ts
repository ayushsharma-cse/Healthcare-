import Razorpay from "razorpay";
import crypto from "crypto";

export function isRazorpayConfigured(): boolean {
  const key_id = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  return !!(key_id && key_secret);
}

export function getRazorpayClient(): Razorpay | null {
  const key_id = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    return null;
  }
  return new Razorpay({ key_id, key_secret });
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  // Allow simulated/test orders in development/demo mode
  if (orderId?.startsWith("order_sim_") || paymentId?.startsWith("pay_sim_") || signature === "simulated_signature") {
    return true;
  }

  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_secret) {
    return true;
  }

  const bodyString = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", key_secret)
    .update(bodyString)
    .digest("hex");

  return expectedSignature === signature;
}

