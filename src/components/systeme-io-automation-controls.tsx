"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type EventName = "booking.created" | "booking.paid";
type Props = {
  bookingCreatedEnabled: boolean;
  bookingPaidEnabled: boolean;
  webhookConfigured: boolean;
};

export function SystemeIoAutomationControls({
  bookingCreatedEnabled,
  bookingPaidEnabled,
  webhookConfigured,
}: Props) {
  const t = useTranslations("AdminAutomations");
  const [enabled, setEnabled] = useState({
    "booking.created": bookingCreatedEnabled,
    "booking.paid": bookingPaidEnabled,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function update(event: EventName) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/automations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, enabled: !enabled[event] }),
      });
      const result = (await response.json()) as {
        event?: EventName;
        enabled?: boolean;
      };
      if (!response.ok || result.event !== event || result.enabled === undefined) {
        setMessage(t("error"));
        return;
      }
      setEnabled((current) => ({ ...current, [event]: result.enabled }));
      setMessage(t("saved"));
    } catch {
      setMessage(t("error"));
    } finally {
      setBusy(false);
    }
  }

  const rows: {
    event: EventName;
    title: string;
    description: string;
  }[] = [
    {
      event: "booking.created",
      title: t("bookingCreated"),
      description: t("bookingCreatedDescription"),
    },
    {
      event: "booking.paid",
      title: t("bookingPaid"),
      description: t("bookingPaidDescription"),
    },
  ];

  return (
    <div className="mt-6 grid gap-4">
      <section
        className={`rounded-2xl border px-5 py-4 ${
          webhookConfigured
            ? "border-[#cfe3d2] bg-[#f1f8f2]"
            : "border-[#f0d7b4] bg-[#fff9ef]"
        }`}
        aria-live="polite"
      >
        <h2 className="text-sm font-bold text-[#173544]">
          {t("connectionTitle")}
        </h2>
        <p className="mt-1 text-sm font-semibold text-[#52645a]">
          {t(webhookConfigured ? "configured" : "notConfigured")}
        </p>
        {!webhookConfigured && (
          <p className="mt-1 text-sm leading-6 text-[#765f56]">
            {t("notConfiguredHint")}
          </p>
        )}
      </section>

      {rows.map((row) => {
        const isEnabled = enabled[row.event];
        const labelId = `systeme-io-${row.event.replace(".", "-")}`;
        return (
          <section
            key={row.event}
            className="flex items-center justify-between gap-5 rounded-2xl border border-[#dce5e1] bg-white p-5 shadow-sm"
          >
            <div className="min-w-0">
              <h2 id={labelId} className="font-bold text-[#173544]">
                {row.title}
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#66736d]">
                {row.description}
              </p>
              <p className="mt-2 text-xs font-bold uppercase tracking-wide text-[#52645a]">
                {t(isEnabled ? "enabled" : "disabled")}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              aria-labelledby={labelId}
              disabled={busy || !webhookConfigured}
              onClick={() => void update(row.event)}
              className={`focus-ring relative inline-flex h-11 w-14 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                isEnabled ? "bg-[#315f49]" : "bg-[#a8b3ad]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-5 rounded-full bg-white shadow transition-transform ${
                  isEnabled ? "translate-x-8" : "translate-x-1"
                }`}
              />
            </button>
          </section>
        );
      })}
      {message && (
        <p
          role={message === t("error") ? "alert" : "status"}
          className={`text-sm font-medium ${
            message === t("error") ? "text-rose-700" : "text-emerald-700"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
