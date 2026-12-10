import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import type { PaymentOrder, PaymentProvider } from "./provider";

export class RazorpayPaymentProvider implements PaymentProvider {
  private readonly client: Razorpay;
  private readonly webhookSecret: string;

  constructor(keyId: string, keySecret: string, webhookSecret: string) {
    this.client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    this.webhookSecret = webhookSecret;
  }

  async createOrder(input: {
    amount: number;
    receipt: string;
    notes: Record<string, string>;
  }): Promise<PaymentOrder> {
    const order = await this.client.orders.create({
      amount: input.amount,
      currency: "INR",
      receipt: input.receipt,
      notes: input.notes,
    });
    return {
      id: order.id,
      amount: Number(order.amount),
      currency: order.currency,
    };
  }

  verifyWebhook(rawBody: string, signature: string) {
    const expected = createHmac("sha256", this.webhookSecret)
      .update(rawBody)
      .digest();
    let received: Buffer;
    try {
      received = Buffer.from(signature, "hex");
    } catch {
      return false;
    }
    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    );
  }
}

export function getRazorpayPaymentProvider() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!keyId || !keySecret || !webhookSecret) {
    throw new Error("Razorpay test credentials and webhook secret are required.");
  }
  return new RazorpayPaymentProvider(keyId, keySecret, webhookSecret);
}
