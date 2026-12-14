"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";
import { rentalDaysBetween } from "@/lib/rental-dates";

export function ProductBookingPanel({
  productId,
  today,
  dailyRent,
  securityDeposit,
  minRentalDays,
  deliveryAvailable,
  deliveryFee,
}: {
  productId: string;
  today: string;
  dailyRent: number;
  securityDeposit: number;
  minRentalDays: number;
  deliveryAvailable: boolean;
  deliveryFee: number;
}) {
  const t = useTranslations("ProductBooking");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [deliverySelected, setDeliverySelected] = useState(false);

  const rentalDays = rentalDaysBetween(startDate, endDate);
  const datesValid =
    rentalDays !== null &&
    rentalDays > 0 &&
    startDate >= today &&
    endDate >= startDate &&
    rentalDays >= minRentalDays;
  const checkoutHref =
    datesValid && rentalDays
      ? `/checkout/${productId}?startDate=${startDate}&endDate=${endDate}&delivery=${deliverySelected ? "1" : "0"}`
      : null;

  return (
    <section className="customer-booking-card rounded-[24px] border border-[#dce6e1] bg-white p-5 shadow-lg sm:p-6">
      <p className="text-sm font-semibold text-[#475467]">{t("dailyRate")}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#102b38]">
        {formatRupees(dailyRent)}
        <span className="ml-1 text-sm font-medium text-[#667085]">
          {t("perDay")}
        </span>
      </p>
      <div className="mt-4 rounded-xl bg-[#f2f4f7] px-4 py-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-[#475467]">{t("deposit")}</span>
          <span className="font-bold text-[#111827]">
            {formatRupees(securityDeposit)}
          </span>
        </div>
        <p className="mt-1 text-xs text-[#667085]">{t("depositNote")}</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#344054]">
          {t("startDate")}
          <input
            type="date"
            min={today}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.currentTarget.value);
              if (endDate && event.currentTarget.value > endDate) {
                setEndDate("");
              }
            }}
            className="customer-input focus-ring mt-1.5 w-full"
          />
        </label>
        <label className="text-sm font-semibold text-[#344054]">
          {t("endDate")}
          <input
            type="date"
            min={startDate || today}
            value={endDate}
            onChange={(event) => setEndDate(event.currentTarget.value)}
            className="customer-input focus-ring mt-1.5 w-full"
          />
        </label>
      </div>

      {deliveryAvailable && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#e4e7ec] p-3 text-sm">
          <input
            type="checkbox"
            checked={deliverySelected}
            onChange={(event) => setDeliverySelected(event.currentTarget.checked)}
            className="mt-0.5 size-4 accent-[#111827]"
          />
          <span className="flex-1">
            <span className="block font-semibold text-[#344054]">
              {t("delivery")}
            </span>
            <span className="mt-0.5 block text-xs text-[#667085]">
              {t("deliveryFee", { amount: formatRupees(deliveryFee) })}
            </span>
          </span>
        </label>
      )}

      {rentalDays !== null && (
        <div
          key={rentalDays}
          className="customer-status mt-4 flex items-center justify-between border-t border-[#e3ebe5] pt-4 text-sm"
          aria-live="polite"
        >
          <span className="text-[#475467]">{t("duration")}</span>
          <span className="font-bold text-[#111827]">
            {t("dayCount", { count: rentalDays })}
          </span>
        </div>
      )}
      {rentalDays !== null && rentalDays < minRentalDays && (
        <p className="mt-2 text-sm text-rose-700">
          {t("minimumDays", { count: minRentalDays })}
        </p>
      )}
      {startDate && endDate && endDate < startDate && (
        <p className="mt-2 text-sm text-rose-700">{t("invalidRange")}</p>
      )}

      {datesValid && rentalDays !== null && (
        <div
          key={`${startDate}-${endDate}`}
          className="customer-estimate mt-4 rounded-2xl border border-[#d7e8d9] bg-[#f1f7ef] p-4"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[#42604d]">
              {t("estimatedRent", { count: rentalDays })}
            </span>
            <strong className="text-lg font-extrabold text-[#173c2e]">
              {formatRupees(dailyRent * rentalDays)}
            </strong>
          </div>
          <p className="mt-1 text-xs leading-5 text-[#6b8172]">
            {t("estimateNote")}
          </p>
        </div>
      )}

      {checkoutHref ? (
        <Link
          href={checkoutHref}
          className="customer-primary-button focus-ring mt-5 block w-full rounded-xl px-5 py-3.5 text-center font-bold"
        >
          {t("proceed")}
        </Link>
      ) : (
        <button
          type="button"
          disabled
          className="mt-5 w-full cursor-not-allowed rounded-xl bg-[#e8eeea] px-5 py-3.5 font-bold text-[#74847a]"
        >
          {t("selectDates")}
        </button>
      )}

      <p className="mt-3 text-center text-xs leading-5 text-[#667085]">
        {t("privacyNote")}
      </p>
      <p className="mt-2 text-center text-xs leading-5 text-[#667085]">
        {t("paymentNote")}
      </p>
    </section>
  );
}
