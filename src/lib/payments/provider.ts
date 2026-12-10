export type PaymentOrder = {
  id: string;
  amount: number;
  currency: string;
};

export interface PaymentProvider {
  createOrder(input: {
    amount: number;
    receipt: string;
    notes: Record<string, string>;
  }): Promise<PaymentOrder>;
  verifyWebhook(rawBody: string, signature: string): boolean;
}
