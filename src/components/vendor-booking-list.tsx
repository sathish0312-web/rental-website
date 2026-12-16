"use client";

import type { BookingStatus } from "@prisma/client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";

type BookingRow = {
  id: string;
  status: BookingStatus;
  dates: string;
  rentalDays: number;
  rentAmount: number;
  commissionAmount: number;
  commissionRefunded: boolean;
  product: { title: string; brand: string; model: string };
  customer: { name: string };
};

export function VendorBookingList({
  booking,
  statusLabel,
}: {
  booking: BookingRow;
  statusLabel: string;
}) {
  const t = useTranslations("VendorBookings");
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const stage =
    booking.status === "PAID"
      ? "PICKUP"
      : booking.status === "PICKED_UP"
        ? "RETURN"
        : null;

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stage) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/vendor/bookings/${booking.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, code }),
      });
      const result = (await response.json()) as {
        status?: "PICKED_UP" | "COMPLETED";
        errorCode?: string;
      };
      if (!response.ok || !result.status) {
        setError(
          result.errorCode === "INVALID_OTP"
            ? t("invalidOtp")
            : result.errorCode === "OTP_ATTEMPTS_EXCEEDED"
              ? t("attemptsExceeded")
              : result.errorCode === "INVALID_BOOKING_STATE" ||
                  result.errorCode === "BOOKING_STATE_CHANGED"
                ? t("stateChanged")
                : t("errorDefault"),
        );
        return;
      }
      setCode("");
      setMessage(
        result.status === "PICKED_UP"
          ? t("pickupVerified")
          : t("returnVerified"),
      );
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking() {
    if (
      !window.confirm(
        booking.commissionAmount > 0
          ? t("cancelConfirm")
          : t("cancelConfirmNoFee"),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/vendor/bookings/${booking.id}/cancel`, {
        method: "POST",
      });
      const result = (await response.json()) as {
        status?: "CANCELLED";
        refundRequired?: boolean;
        errorCode?: string;
      };
      if (!response.ok || result.status !== "CANCELLED") {
        setError(
          result.errorCode === "PAYMENT_NOT_CONFIRMED"
            ? t("paymentNotConfirmed")
            : result.errorCode === "INVALID_BOOKING_STATE" ||
                result.errorCode === "BOOKING_STATE_CHANGED"
              ? t("stateChanged")
              : t("errorDefault"),
        );
        return;
      }
      setMessage(
        result.refundRequired
          ? t("cancellationRefundPending")
          : t("cancellationNoFee"),
      );
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
              {statusLabel}
            </span>
            <span className="text-xs font-semibold text-[#718078]">
              {booking.dates} · {t("dayCount", { count: booking.rentalDays })}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold">{booking.product.title}</h2>
          <p className="mt-1 text-sm text-[#66736d]">
            {[booking.product.brand, booking.product.model]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="mt-2 text-sm text-[#52645a]">
            {t("customer")}: {booking.customer.name}
          </p>
        </div>
        <p className="text-sm font-bold text-[#111827]">
          {formatRupees(booking.rentAmount)}
        </p>
      </div>

      {booking.status === "CANCELLED" && (
        <p className="mt-4 rounded-xl bg-[#fef3c7] p-4 text-sm leading-6 text-[#713f12]">
          {booking.commissionAmount === 0
            ? t("cancellationNoFee")
            : booking.commissionRefunded
              ? t("cancellationRefunded")
              : t("cancellationRefundPending")}
        </p>
      )}
      {booking.status === "PAID" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void cancelBooking()}
          className="focus-ring mt-4 rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50"
        >
          {t("cancelBooking")}
        </button>
      )}
      {stage && (
        <form
          onSubmit={verify}
          className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-5 sm:grid-cols-[1fr_auto]"
        >
          <label className="text-sm font-semibold text-[#52645a]">
            {stage === "PICKUP" ? t("pickupCode") : t("returnCode")}
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{4}"
              maxLength={4}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 4))
              }
              className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] px-3 py-2 font-mono text-lg tracking-[0.3em]"
            />
          </label>
          <button
            type="submit"
            disabled={busy || code.length !== 4}
            className="focus-ring self-end rounded-xl bg-[#111827] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? t("verifying") : stage === "PICKUP" ? t("verifyPickup") : t("verifyReturn")}
          </button>
        </form>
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
    </article>
  );
}
