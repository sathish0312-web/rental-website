"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadRazorpayScript } from "@/lib/payments/razorpay-client";

type Plan = {
  id: string;
  slug: string;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  maxActiveListings: number | null;
  commissionPct: number;
};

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

const cardStyles = [
  "border-[#2c3540] bg-[#2c3540] text-white",
  "border-[#c5d5e2] bg-[#dce7f0] text-[#2c3540]",
  "border-[#e8bd1b] bg-[#ffd43b] text-[#2c3540]",
];

export function SubscriptionCheckout({
  plans,
  currentPlanId,
  currentBillingCycle,
  autoDeductFromPayout,
  launchPromoActive,
  vendorName,
  simulatorEnabled,
}: {
  plans: Plan[];
  currentPlanId: string | null;
  currentBillingCycle: "MONTHLY" | "ANNUAL" | null;
  autoDeductFromPayout: boolean;
  launchPromoActive: boolean;
  vendorName: string;
  simulatorEnabled: boolean;
}) {
  const t = useTranslations("VendorSubscription");
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [autoDeduct, setAutoDeduct] = useState(autoDeductFromPayout);
  const [transactionId, setTransactionId] = useState("");
  const [busyPlanId, setBusyPlanId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const planCopy: Record<string, { title: string; features: string[] }> = {
    "basic-verified": {
      title: t("basic-verified.title"),
      features: t.raw("basic-verified.features") as string[],
    },
    "business-plus": {
      title: t("business-plus.title"),
      features: t.raw("business-plus.features") as string[],
    },
    "unlimited-pro": {
      title: t("unlimited-pro.title"),
      features: t.raw("unlimited-pro.features") as string[],
    },
  };

  async function createOrder(plan: Plan) {
    setBusy(true);
    setBusyPlanId(plan.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/vendor/subscription/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          billingCycle,
          autoDeductFromPayout: autoDeduct,
        }),
      });
      const result = (await response.json()) as
        | OrderResponse
        | { errorCode?: string };
      if (!response.ok || !("mode" in result)) {
        setError(
          "errorCode" in result && result.errorCode === "PAYMENT_NOT_CONFIGURED"
            ? t("paymentConfig")
            : "errorCode" in result && result.errorCode === "SUBSCRIPTION_ACTIVE"
              ? t("alreadyActive")
              : t("errorDefault"),
        );
        return;
      }
      if (result.mode === "SIMULATOR") {
        setTransactionId(result.transactionId);
        return;
      }
      await openRazorpay(result);
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
      setBusyPlanId("");
    }
  }

  async function openRazorpay(
    order: Extract<OrderResponse, { mode: "RAZORPAY" }>,
  ) {
    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay checkout did not load.");
    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Rent Bee",
      description: t("subscriptionPayment"),
      order_id: order.orderId,
      prefill: { name: order.vendorName || vendorName },
      theme: { color: "#2c3540" },
      handler: () => {
        setMessage(t("awaitingWebhook"));
        void confirmSubscription(order.transactionId);
      },
      modal: {
        ondismiss: () => setMessage(t("awaitingWebhook")),
      },
    });
    checkout.open();
  }

  async function confirmSubscription(id: string) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        const response = await fetch(
          `/api/vendor/subscription/status?transactionId=${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        if (!response.ok) continue;
        const result = (await response.json()) as { status?: string };
        if (result.status === "SUCCEEDED") {
          setMessage(t("success"));
          router.refresh();
          return;
        }
        if (result.status === "FAILED") {
          setError(t("failure"));
          router.refresh();
          return;
        }
      } catch {
        setMessage(t("awaitingWebhook"));
      }
    }
    router.refresh();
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

  async function saveAutoDeduct(enabled: boolean) {
    setAutoDeduct(enabled);
    setError("");
    try {
      const response = await fetch("/api/vendor/subscription/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoDeductFromPayout: enabled }),
      });
      if (!response.ok) {
        setAutoDeduct(!enabled);
        setError(t("autoDeductSaveError"));
        return;
      }
    } catch {
      setAutoDeduct(!enabled);
      setError(t("autoDeductSaveError"));
    }
  }

  return (
    <section className="mt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold text-[#2c3540]">{t("choosePlan")}</h2>
          <p className="mt-1 text-sm text-[#66736d]">{t("under500")}</p>
        </div>
        <div
          aria-label={t("billingCycle")}
          className="inline-flex self-start rounded-full border border-[#dce7f0] bg-white p-1"
        >
          {(["MONTHLY", "ANNUAL"] as const).map((cycle) => (
            <button
              type="button"
              key={cycle}
              aria-pressed={billingCycle === cycle}
              onClick={() => setBillingCycle(cycle)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                billingCycle === cycle
                  ? "bg-[#2c3540] text-white"
                  : "text-[#52645a]"
              }`}
            >
              {t(cycle === "MONTHLY" ? "monthly" : "annual")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {plans.map((plan, index) => {
          const samePlan = currentPlanId === plan.id;
          const current = samePlan && currentBillingCycle === billingCycle;
          const price =
            billingCycle === "ANNUAL" ? plan.annualPrice : plan.monthlyPrice;
          const copy = planCopy[plan.slug];
          return (
            <article
              key={plan.id}
              className={`flex flex-col rounded-[24px] border p-5 shadow-sm ${cardStyles[index] ?? cardStyles[0]}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] opacity-70">
                    {current ? t("currentPlanBadge") : t("monthlyPlan")}
                  </p>
                  <h3 className="mt-2 text-xl font-extrabold">
                    {copy?.title ?? plan.name}
                  </h3>
                </div>
                {current && (
                  <span className="rounded-full bg-[#ffd43b] px-3 py-1 text-xs font-extrabold text-[#2c3540]">
                    {t("active")}
                  </span>
                )}
              </div>
              <p className="mt-5 text-4xl font-black">
                ₹{price.toLocaleString("en-IN")}
                <span className="ml-1 text-sm font-semibold opacity-70">
                  / {billingCycle === "ANNUAL" ? t("year") : t("month")}
                </span>
              </p>
              <p className="mt-1 text-sm opacity-75">
                {plan.maxActiveListings
                  ? t("listingLimit", { count: plan.maxActiveListings })
                  : t("unlimitedListings")}
                {" · "}
                {t("commissionRate", {
                  commission: launchPromoActive ? 0 : plan.commissionPct,
                  payout: launchPromoActive ? 100 : 100 - plan.commissionPct,
                })}
              </p>
              <ul className="mt-5 flex-1 space-y-3 border-t border-current/15 pt-5 text-sm">
                {(copy?.features ?? []).map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <span aria-hidden="true">✓</span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={busy || current}
                onClick={() => void createOrder(plan)}
                className="focus-ring mt-6 rounded-xl bg-[#2c3540] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#1d252e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyPlanId === plan.id
                  ? t("processing")
                  : current
                    ? t("currentPlanBadge")
                    : samePlan
                      ? t("changeBilling")
                    : t(currentPlanId ? "upgradePlan" : "subscribe", { amount: price })}
              </button>
            </article>
          );
        })}
      </div>

      <label className="mt-5 flex items-start gap-3 rounded-2xl border border-[#dce7f0] bg-white p-4 text-sm text-[#344054]">
        <input
          type="checkbox"
          checked={autoDeduct}
          onChange={(event) => {
            if (currentPlanId) {
              void saveAutoDeduct(event.target.checked);
            } else {
              setAutoDeduct(event.target.checked);
            }
          }}
          className="mt-0.5 size-4 accent-[#2c3540]"
        />
        <span>
          <strong className="block">{t("autoDeductTitle")}</strong>
          <span className="mt-1 block text-[#66736d]">{t("autoDeductDescription")}</span>
        </span>
      </label>

      {simulatorEnabled && transactionId && (
        <div className="mt-4 rounded-2xl border border-dashed border-[#b7c8b7] bg-white p-4">
          <p className="text-sm font-semibold text-[#52645a]">{t("simulatorNote")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void simulate("SUCCEEDED")}
              className="focus-ring rounded-lg bg-[#2c3540] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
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
      {message && <p role="status" className="mt-4 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
    </section>
  );
}
