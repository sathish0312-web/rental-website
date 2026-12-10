"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadRazorpayScript } from "@/lib/payments/razorpay-client";

type OrderResponse =
  | {
      mode: "SIMULATOR";
      transactionId: string;
      amount: number;
      currency: string;
    }
  | {
      mode: "RAZORPAY";
      transactionId: string;
      amount: number;
      currency: string;
      keyId: string;
      orderId: string;
      vendorName: string;
    };

export function SubscriptionCheckout({
  amount,
  active,
  simulatorEnabled,
  vendorName,
}: {
  amount: number;
  active: boolean;
  simulatorEnabled: boolean;
  vendorName: string;
}) {
  const t = useTranslations("VendorSubscription");
  const router = useRouter();
  const [transactionId, setTransactionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function createOrder() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/vendor/subscription/order", {
        method: "POST",
      });
      const result = (await response.json()) as
        | OrderResponse
        | { errorCode?: string };
      if (!response.ok || !("mode" in result)) {
        const code = "errorCode" in result ? result.errorCode : undefined;
        setError(
          code === "PAYMENT_NOT_CONFIGURED"
            ? t("paymentConfig")
            : code === "SUBSCRIPTION_ACTIVE"
              ? t("alreadyActive")
              : t("errorDefault"),
        );
        return;
      }
      if (result.mode === "SIMULATOR") {
        setTransactionId(result.transactionId);
        return;
      }

      await openRazorpay(result, vendorName);
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function openRazorpay(order: Extract<OrderResponse, { mode: "RAZORPAY" }>, shopName: string) {
    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay checkout did not load.");

    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "NammaRent TN",
      description: t("fee"),
      order_id: order.orderId,
      prefill: { name: shopName },
      theme: { color: "#111827" },
      handler: () => {
        setMessage(t("awaitingWebhook"));
        router.refresh();
      },
      modal: {
        ondismiss: () => setMessage(t("awaitingWebhook")),
      },
    });
    checkout.open();
  }

  async function simulate(outcome: "SUCCEEDED" | "FAILED") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vendor/subscription/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId, outcome }),
      });
      if (!response.ok) {
        setError(t("errorDefault"));
        return;
      }
      setMessage(outcome === "SUCCEEDED" ? t("success") : t("failure"));
      setTransactionId("");
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!active && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void createOrder()}
          className="focus-ring w-full rounded-xl bg-[#111827] px-5 py-4 font-bold text-white transition hover:bg-[#245642] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? t("processing") : t("subscribe", { amount })}
        </button>
      )}
      {simulatorEnabled && transactionId && (
        <div className="mt-4 rounded-2xl border border-dashed border-[#b7c8b7] bg-[#f7faf4] p-4">
          <p className="text-sm font-semibold text-[#52645a]">
            {t("simulatorNote")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void simulate("SUCCEEDED")}
              className="focus-ring rounded-lg bg-[#111827] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {t("simulateSuccess")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void simulate("FAILED")}
              className="focus-ring rounded-lg border border-[#e7c4c0] px-3 py-2 text-xs font-bold text-[#9b473e] disabled:opacity-50"
            >
              {t("simulateFailure")}
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className="mt-4 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

