"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  adminReply: string | null;
  createdAt: string;
};

export function SupportCenter({
  tickets,
  statusLabels,
  priorityLabels,
  audience,
}: {
  tickets: SupportTicket[];
  statusLabels: Record<SupportTicket["status"], string>;
  priorityLabels: Record<SupportTicket["priority"], string>;
  audience: "customer" | "vendor";
}) {
  const t = useTranslations(
    audience === "vendor" ? "VendorSupport" : "CustomerSupport",
  );
  const isCustomer = audience === "customer";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch(
        audience === "vendor" ? "/api/vendor/support" : "/api/customer/support",
        {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: String(formData.get("subject") ?? ""),
          message: String(formData.get("message") ?? ""),
        }),
        },
      );
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(
          result.errorCode === "INVALID_TICKET"
            ? t("invalidTicket")
            : t("errorDefault"),
        );
        return;
      }
      form.reset();
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className={`page-shell py-8 sm:py-12 ${isCustomer ? "customer-page-enter" : ""}`}
    >
      <header className="customer-support-hero">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#f0c77d]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#d3e1dc]">
            {t("description")}
          </p>
        </div>
        <span className="customer-support-hero__icon" aria-hidden="true">
          ?
        </span>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <form
          onSubmit={submit}
          className="customer-detail-card h-fit rounded-[24px] border border-[#dce6e1] bg-white p-5 shadow-sm sm:p-7"
        >
          <h2 className="text-lg font-bold text-[#102b38]">{t("newTicket")}</h2>
          <label className="customer-field mt-5 block text-sm font-semibold">
            {t("subject")}
            <input
              name="subject"
              required
              minLength={5}
              maxLength={120}
              className="customer-input mt-2 w-full"
            />
          </label>
          <label className="customer-field mt-4 block text-sm font-semibold">
            {t("message")}
            <textarea
              name="message"
              required
              minLength={10}
              maxLength={5000}
              rows={6}
              className="customer-input mt-2 w-full"
            />
          </label>
          {success && (
            <p
              role="status"
              aria-live="polite"
              className="customer-status customer-status--success mt-4 rounded-xl px-4 py-3 text-sm"
            >
              {t("created")}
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
          <button
            type="submit"
            disabled={busy}
            className="customer-primary-button focus-ring mt-5 w-full rounded-xl px-5 py-3 font-bold disabled:opacity-50"
          >
            {busy ? (
              <span className="inline-flex items-center justify-center gap-2">
                <span className="customer-spinner" aria-hidden="true" />
                {t("sending")}
              </span>
            ) : (
              t("submit")
            )}
          </button>
        </form>

        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#111827]">{t("history")}</h2>
              <p className="mt-1 text-sm text-[#66736d]">{t("historyDescription")}</p>
            </div>
            <span className="rounded-full bg-[#e7f0e7] px-3 py-1 text-xs font-bold text-[#315140]">
              {tickets.length}
            </span>
          </div>
          {tickets.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-7 text-center text-sm text-[#66736d]">
              {t("empty")}
            </p>
          ) : (
            <div className="customer-stagger mt-4 grid gap-4">
              {tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className="customer-card-lift rounded-2xl border border-[#dce6e1] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="font-bold text-[#111827]">{ticket.subject}</h3>
                    <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
                      {statusLabels[ticket.status]}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#66736d]">
                    {ticket.createdAt} · {priorityLabels[ticket.priority]}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#475467]">
                    {ticket.message}
                  </p>
                  {ticket.adminReply && (
                    <div className="mt-4 rounded-xl bg-[#eef5e5] p-4">
                      <p className="text-xs font-bold text-[#315140]">{t("adminReply")}</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#344054]">
                        {ticket.adminReply}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
