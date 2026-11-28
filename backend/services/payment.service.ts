import Razorpay from "razorpay";
import crypto from "crypto";

export function getRazorpayClient(): Razorpay {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error(
      "Razorpay credentials are not configured in environment variables (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)"
    );
  }
  return new Razorpay({ key_id, key_secret });
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_secret) {
    throw new Error("RAZORPAY_KEY_SECRET is not configured");
  }

  const bodyString = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", key_secret)
    .update(bodyString)
    .digest("hex");

  return expectedSignature === signature;
}
