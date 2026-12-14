"use client";

import { useState } from "react";
import type { PayoutStatus } from "@prisma/client";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";

type RefundBooking = {
  id: string;
  startDate: string;
  endDate: string;
  rentAmount: number;
  commissionAmount: number;
  paymentConfirmed: boolean;
  product: { title: string };
  customer: { name: string };
  vendor: { shopName: string };
};

type PayoutRow = {
  id: string;
  grossRent: number;
  commission: number;
  deliveryAmount: number;
  netAmount: number;
  deductionsTotal: number;
  status: PayoutStatus;
  reference: string | null;
  paidAt: string | null;
  createdAt: string;
  vendor: { shopName: string };
  bookingTitle: string | null;
  bookingDates: string | null;
};

function messageKey(errorCode?: string) {
  switch (errorCode) {
    case "INVALID_REFERENCE":
      return "invalidReference";
    case "REFERENCE_ALREADY_USED":
      return "referenceUsed";
    case "PAYMENT_NOT_CONFIRMED":
      return "paymentNotConfirmed";
    case "INVALID_BOOKING_STATE":
    case "BOOKING_STATE_CHANGED":
    case "INVALID_PAYOUT_STATE":
    case "PAYOUT_STATE_CHANGED":
    case "PAYOUT_FULLY_DEDUCTED":
      return "stateChanged";
    case "BOOKING_NOT_FOUND":
    case "PAYOUT_NOT_FOUND":
      return "notFound";
    default:
      return "errorDefault";
  }
}
function ReferenceInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <label className="block text-sm font-semibold text-[#52645a]">
      {label}
      <input
        required
        minLength={3}
        maxLength={100}
        pattern="[A-Za-z0-9._/-]+"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
      />
    </label>
  );
}

export function AdminBookingFeeRefundCard({
  booking,
}: {
  booking: RefundBooking;
}) {
  const t = useTranslations("AdminPayouts");
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(t("refundConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/bookings/${booking.id}/refund-booking-fee`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        },
      );
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(t(messageKey(result.errorCode)));
        return;
      }
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#111827]">{booking.product.title}</h3>
          <p className="mt-1 text-sm text-[#66736d]">
            {booking.startDate} – {booking.endDate}
          </p>
          <p className="mt-2 text-sm text-[#52645a]">
            {t("vendor")}: {booking.vendor.shopName} · {t("customer")}:{" "}
            {booking.customer.name}
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          {t("vendorCancelled")}
        </span>
      </div>
      <dl className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-4 sm:grid-cols-2 lg:grid-cols-3">
        <Amount label={t("grossRent")} amount={booking.rentAmount} />
        <Amount
          label={t("commissionRefundAmount")}
          amount={booking.commissionAmount}
          strong
        />
      </dl>
      {!booking.paymentConfirmed ? (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {t("paymentNotConfirmed")}
        </p>
      ) : (
        <form
          onSubmit={submit}
          className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-5 sm:grid-cols-[1fr_auto]"
        >
          <ReferenceInput
            value={reference}
            onChange={setReference}
            label={t("refundReference")}
          />
          <button
            type="submit"
            disabled={busy || success}
            className="focus-ring self-end rounded-xl bg-[#111827] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? t("processing") : t("markRefunded")}
          </button>
        </form>
      )}
      {success && (
        <p role="status" className="mt-4 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
          {t("refundSuccess")}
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

export function AdminPayoutCard({ payout }: { payout: PayoutRow }) {
  const t = useTranslations("AdminPayouts");
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const canPay =
    payout.netAmount > 0 &&
    (payout.status === "ELIGIBLE" || payout.status === "PENDING");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(t("payoutConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/payouts/${payout.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(t(messageKey(result.errorCode)));
        return;
      }
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#111827]">
            {payout.bookingTitle ?? t("bookingUnavailable")}
          </h3>
          <p className="mt-1 text-sm text-[#66736d]">
            {payout.vendor.shopName} · {payout.bookingDates ?? payout.createdAt}
          </p>
        </div>
        <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
          {t(`statuses.${payout.status}`)}
        </span>
      </div>
      <dl className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <Amount label={t("grossRent")} amount={payout.grossRent} />
        <Amount label={t("commission")} amount={payout.commission} />
        <Amount label={t("delivery")} amount={payout.deliveryAmount} />
        <Amount label={t("vendorNet")} amount={payout.netAmount} strong />
      </dl>
      {payout.deductionsTotal > 0 && (
        <p className="mt-3 text-xs text-[#66736d]">
          {t("subscriptionDeductions")}: {formatRupees(payout.deductionsTotal)}
        </p>
      )}
      <p className="mt-4 text-xs text-[#66736d]">
        {t("reference")}: {payout.reference ?? t("notRecorded")} · {t("paidAt")}:{" "}
        {payout.paidAt ?? t("notPaid")}
      </p>
      {canPay && (
        <form
          onSubmit={submit}
          className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-5 sm:grid-cols-[1fr_auto]"
        >
          <ReferenceInput
            value={reference}
            onChange={setReference}
            label={t("payoutReference")}
          />
          <button
            type="submit"
            disabled={busy || success}
            className="focus-ring self-end rounded-xl bg-[#111827] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? t("processing") : t("markPaid")}
          </button>
        </form>
      )}
      {success && (
        <p role="status" className="mt-4 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
          {t("payoutSuccess")}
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

function Amount({
  label,
  amount,
  strong = false,
}: {
  label: string;
  amount: number;
  strong?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold text-[#718078]">{label}</dt>
      <dd
        className={`mt-1 text-sm ${
          strong ? "font-extrabold text-[#111827]" : "font-semibold text-[#344054]"
        }`}
      >
        {formatRupees(amount)}
      </dd>
    </div>
  );
}

