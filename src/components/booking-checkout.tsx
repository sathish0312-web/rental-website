"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  loadRazorpayScript,
  type RazorpayOptions,
} from "@/lib/payments/razorpay-client";

type OrderResponse =
  | {
      mode: "SIMULATOR";
      bookingId: string;
      transactionId: string;
      amount: number;
      currency: string;
    }
  | {
      mode: "RAZORPAY";
      bookingId: string;
      transactionId: string;
      amount: number;
      currency: string;
      keyId: string;
      orderId: string;
      vendorName: string;
    }
  | {
      mode: "PROMO";
      bookingId: string;
    };

export function BookingCheckout({
  productId,
  startDate,
  endDate,
  delivery,
  customerName,
  amount,
  simulatorEnabled,
  promoActive,
}: {
  productId: string;
  startDate: string;
  endDate: string;
  delivery: boolean;
  customerName: string;
  amount: number;
  simulatorEnabled: boolean;
  promoActive: boolean;
}) {
  const t = useTranslations("Checkout");
  const router = useRouter();
  const [order, setOrder] = useState<Extract<OrderResponse, { mode: "SIMULATOR" }> | null>(null);
  const [razorpayOrder, setRazorpayOrder] = useState<
    Extract<OrderResponse, { mode: "RAZORPAY" }> | null
  >(null);
  const [retryPayment, setRetryPayment] = useState(false);
  const [bookingId, setBookingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  function showConfirmation(id: string) {
    setConfirmed(true);
    playBookingSuccessSound();
    window.setTimeout(() => router.push(`/customer/booking/${id}`), 2200);
  }

  async function createOrder() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/bookings/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, startDate, endDate, delivery }),
      });
      const result = (await response.json()) as
        | OrderResponse
        | { errorCode?: string };
      if (!response.ok || !("mode" in result)) {
        setError(t(errorKey(result)));
        return;
      }

      setBookingId(result.bookingId);
      if (result.mode === "PROMO") {
        showConfirmation(result.bookingId);
        return;
      }
      if (result.mode === "SIMULATOR") {
        setOrder(result);
        return;
      }
      setRazorpayOrder(result);
      try {
        await openRazorpay(result);
      } catch (error) {
        setRetryPayment(true);
        throw error;
      }
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function simulate(outcome: "SUCCEEDED" | "FAILED") {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/bookings/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId: order.transactionId, outcome }),
      });
      const result = (await response.json()) as {
        bookingId?: string;
        errorCode?: string;
      };
      if (!response.ok || !result.bookingId) {
        setError(t("errorDefault"));
        return;
      }
      if (outcome === "SUCCEEDED") {
        showConfirmation(result.bookingId);
        return;
      }
      setMessage(t("simulationFailed"));
      setOrder(null);
      setBookingId("");
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function openRazorpay(
    razorpayOrder: Extract<OrderResponse, { mode: "RAZORPAY" }>,
  ) {
    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay checkout did not load.");
    const options: RazorpayOptions = {
      key: razorpayOrder.keyId,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      name: "Rent Bee",
      description: t("paymentDescription"),
      order_id: razorpayOrder.orderId,
      prefill: { name: customerName },
      theme: { color: "#111827" },
      handler: () => {
        setRetryPayment(false);
        setMessage(t("awaitingWebhook"));
        void waitForConfirmedBooking(razorpayOrder.bookingId);
      },
      modal: {
        ondismiss: () => {
          setRetryPayment(true);
          setMessage(t("paymentWindowClosed"));
        },
      },
    };
    new window.Razorpay(options).open();
  }

  async function waitForConfirmedBooking(id: string) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      try {
        const response = await fetch(`/api/bookings/${id}/status`, {
          cache: "no-store",
        });
        if (!response.ok) continue;
        const result = (await response.json()) as { status?: string };
        if (result.status === "PAID") {
          showConfirmation(id);
          return;
        }
      } catch {
        setMessage(t("awaitingWebhook"));
      }
    }
    setMessage(t("confirmationDelayed"));
  }

  return (
    <div>
      {confirmed && (
        <div className="booking-success-overlay">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-success-title"
            className="booking-success-card"
          >
            <div className="booking-success-icon" aria-hidden="true">
              <svg viewBox="0 0 52 52">
                <path d="m14 27 8 8 17-19" />
              </svg>
            </div>
            <h2 id="booking-success-title">{t("bookingSuccessTitle")}</h2>
            <p>
              {promoActive
                ? t("launchPromoBookingSuccessText")
                : t("bookingSuccessText")}
            </p>
            <button
              type="button"
              onClick={() => router.push(`/customer/booking/${bookingId}`)}
              className="customer-primary-button focus-ring mt-5 rounded-xl px-5 py-3 text-sm font-bold"
            >
              {t("continueToBooking")}
            </button>
          </section>
        </div>
      )}
      <button
        type="button"
        disabled={busy || Boolean(bookingId)}
        onClick={() => void createOrder()}
        className="customer-primary-button focus-ring w-full rounded-xl px-5 py-4 font-bold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? (
          <span className="inline-flex items-center justify-center gap-2">
            <span className="customer-spinner" aria-hidden="true" />
            {t("processing")}
          </span>
        ) : (
          promoActive
            ? t("confirmLaunchPromoBooking")
            : t("payNow", { amount: formatAmount(amount) })
        )}
      </button>
      {razorpayOrder && retryPayment && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setError("");
            void openRazorpay(razorpayOrder)
              .catch(() => setError(t("errorDefault")))
              .finally(() => setBusy(false));
          }}
          className="focus-ring mt-3 w-full rounded-xl border border-[#cbd9ce] bg-white px-5 py-3 font-semibold text-[#315140] transition hover:bg-[#f3f7f1] disabled:opacity-50"
        >
          {t("retryPayment")}
        </button>
      )}
      {simulatorEnabled && order && (
        <div className="mt-4 rounded-xl border border-dashed border-[#b8cdbd] bg-[#f5f8f3] p-4">
          <p className="text-sm font-semibold text-[#475467]">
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
              className="focus-ring rounded-lg border border-[#d0d5dd] px-3 py-2 text-xs font-bold text-[#475467] disabled:opacity-50"
            >
              {t("simulateFailure")}
            </button>
          </div>
        </div>
      )}
      {message && (
        <p
          role="status"
          aria-live="polite"
          className="customer-status customer-status--success mt-4 rounded-xl px-4 py-3 text-sm"
        >
          {message}
        </p>
      )}
      {bookingId && !order && (
        <p className="sr-only" aria-live="polite">
          {t("awaitingWebhook")}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="customer-status customer-status--error mt-4 rounded-xl px-4 py-3 text-sm"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function formatAmount(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function playBookingSuccessSound() {
  try {
    const context = new AudioContext();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.connect(context.destination);
    for (const [index, frequency] of [660, 880].entries()) {
      const oscillator = context.createOscillator();
      const start = context.currentTime + index * 0.12;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.connect(gain);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      oscillator.start(start);
      oscillator.stop(start + 0.19);
    }
    window.setTimeout(() => void context.close(), 600);
  } catch {
    // Audio is a progressive enhancement; confirmation never depends on it.
  }
}

function errorKey(result: OrderResponse | { errorCode?: string }) {
  if (!("errorCode" in result) || !result.errorCode) return "errorDefault";
  const errorMap: Record<string, string> = {
    DATES_UNAVAILABLE: "datesUnavailable",
    START_DATE_IN_PAST: "invalidDateRange",
    INVALID_DATE_RANGE: "invalidDateRange",
    MINIMUM_RENTAL_DAYS: "minimumDays",
    DELIVERY_UNAVAILABLE: "deliveryUnavailable",
    PAYMENT_NOT_CONFIGURED: "paymentNotConfigured",
    BOOKING_SECURITY_NOT_CONFIGURED: "securityNotConfigured",
  };
  return errorMap[result.errorCode] ?? "errorDefault";
}
