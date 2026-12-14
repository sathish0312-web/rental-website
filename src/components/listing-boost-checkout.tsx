"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadRazorpayScript } from "@/lib/payments/razorpay-client";
import { DISTRICT_SPOTLIGHT_PRICE } from "@/lib/subscription-plans";

type BoostOrder =
  | { mode: "SIMULATOR"; transactionId: string }
  | {
      mode: "RAZORPAY";
      transactionId: string;
      amount: number;
      currency: string;
      keyId: string;
      orderId: string;
    };

export function ListingBoostCheckout({
  products,
  simulatorEnabled,
  freeSpotlightAvailable,
}: {
  products: { id: string; title: string }[];
  simulatorEnabled: boolean;
  freeSpotlightAvailable: boolean;
}) {
  const t = useTranslations("VendorSubscription");
  const router = useRouter();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [transactionId, setTransactionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function activateFreeSpotlight() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vendor/boost/free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!response.ok) {
        setError(t("spotlightError"));
        return;
      }
      setMessage(t("spotlightSuccess"));
      router.refresh();
    } catch {
      setError(t("spotlightError"));
    } finally {
      setBusy(false);
    }
  }

  async function createOrder() {
    if (!productId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/vendor/boost/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const result = (await response.json()) as
        | BoostOrder
        | { errorCode?: string };
      if (!response.ok || !("mode" in result)) {
        setError(t("spotlightError"));
        return;
      }
      if (result.mode === "SIMULATOR") {
        setTransactionId(result.transactionId);
        return;
      }
      await openCheckout(result);
    } catch {
      setError(t("spotlightError"));
    } finally {
      setBusy(false);
    }
  }

  async function openCheckout(order: Extract<BoostOrder, { mode: "RAZORPAY" }>) {
    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay checkout did not load.");
    new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Rent Bee",
      description: t("spotlightTitle"),
      order_id: order.orderId,
      prefill: { name: "Rent Bee Vendor" },
      theme: { color: "#2c3540" },
      handler: () => void checkStatus(order.transactionId),
      modal: { ondismiss: () => setMessage(t("spotlightPending")) },
    }).open();
  }

  async function checkStatus(id: string) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        const response = await fetch(
          `/api/vendor/boost/status?transactionId=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        if (!response.ok) continue;
        const result = (await response.json()) as { status?: string };
        if (result.status === "SUCCEEDED") {
          setMessage(t("spotlightSuccess"));
          router.refresh();
          return;
        }
        if (result.status === "FAILED") {
          setError(t("spotlightFailure"));
          return;
        }
      } catch {
        setMessage(t("spotlightPending"));
      }
    }
    setMessage(t("spotlightPending"));
  }

  async function simulate(outcome: "SUCCEEDED" | "FAILED") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vendor/boost/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId, outcome }),
      });
      if (!response.ok) {
        setError(t("spotlightError"));
        return;
      }
      if (outcome === "SUCCEEDED") {
        setMessage(t("spotlightSuccess"));
        setTransactionId("");
        router.refresh();
      } else {
        setError(t("spotlightFailure"));
        setTransactionId("");
      }
    } catch {
      setError(t("spotlightError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 rounded-[24px] border border-[#dce7f0] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#2c3540]">{t("spotlightTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#66736d]">
            {t("spotlightDescription")}
          </p>
        </div>
        <span className="rounded-full bg-[#ffd43b] px-4 py-2 text-sm font-extrabold text-[#2c3540]">
          ₹{DISTRICT_SPOTLIGHT_PRICE} / 7 days
        </span>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-xs font-semibold text-[#52645a]">
          {t("spotlightProduct")}
          <select
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            className="focus-ring mt-1.5 w-full rounded-xl border border-[#dce3db] bg-white px-3 py-3 text-sm"
          >
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-2 sm:self-end">
          {freeSpotlightAvailable && (
            <button
              type="button"
              disabled={busy || !productId}
              onClick={() => void activateFreeSpotlight()}
              className="focus-ring rounded-xl bg-[#ffd43b] px-5 py-3 text-sm font-bold text-[#2c3540] disabled:opacity-50"
            >
              {t("useFreeSpotlight")}
            </button>
          )}
          <button
            type="button"
            disabled={busy || !productId}
            onClick={() => void createOrder()}
            className="focus-ring rounded-xl bg-[#2c3540] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? t("processing") : t("buySpotlight")}
          </button>
        </div>
      </div>
      {simulatorEnabled && transactionId && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void simulate("SUCCEEDED")} className="rounded-lg bg-[#2c3540] px-3 py-2 text-xs font-bold text-white">{t("simulateSuccess")}</button>
          <button type="button" disabled={busy} onClick={() => void simulate("FAILED")} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">{t("simulateFailure")}</button>
        </div>
      )}
      {message && <p role="status" className="mt-3 text-sm text-emerald-700">{message}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    </section>
  );
}
