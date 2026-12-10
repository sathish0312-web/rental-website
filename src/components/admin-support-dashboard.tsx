"use client";

import { useState } from "react";
import type { FraudAlertStatus, SupportStatus, TicketPriority } from "@prisma/client";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type TicketRow = {
  id: string;
  subject: string;
  message: string;
  status: SupportStatus;
  priority: TicketPriority;
  adminReply: string | null;
  createdAt: string;
  user: { name: string; email: string | null; mobile: string | null };
  vendor: { shopName: string } | null;
};

type FraudRow = {
  id: string;
  reason: string;
  status: FraudAlertStatus;
  createdAt: string;
  chat: {
    body: string;
    bookingId: string | null;
    sender: { name: string };
  };
};

export function AdminSupportDashboard({
  tickets,
  fraudAlerts,
}: {
  tickets: TicketRow[];
  fraudAlerts: FraudRow[];
}) {
  const t = useTranslations("AdminSupport");
  return (
    <main className="page-shell py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
        {t("eyebrow")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>

      <section className="mt-9">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">{t("ticketsTitle")}</h2>
            <p className="mt-1 text-sm text-[#66736d]">{t("ticketsDescription")}</p>
          </div>
          <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
            {tickets.length}
          </span>
        </div>
        {tickets.length === 0 ? (
          <EmptyState>{t("noTickets")}</EmptyState>
        ) : (
          <div className="mt-4 grid gap-4">
            {tickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">{t("fraudTitle")}</h2>
            <p className="mt-1 text-sm text-[#66736d]">{t("fraudDescription")}</p>
          </div>
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
            {fraudAlerts.filter((alert) => alert.status === "OPEN").length}
          </span>
        </div>
        {fraudAlerts.length === 0 ? (
          <EmptyState>{t("noFraud")}</EmptyState>
        ) : (
          <div className="mt-4 grid gap-4">
            {fraudAlerts.map((alert) => (
              <FraudCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function TicketCard({ ticket }: { ticket: TicketRow }) {
  const t = useTranslations("AdminSupport");
  const router = useRouter();
  const [status, setStatus] = useState<SupportStatus>(ticket.status);
  const [reply, setReply] = useState(ticket.adminReply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch(`/api/admin/support/tickets/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          ...(reply.trim() ? { adminReply: reply.trim() } : {}),
        }),
      });
      if (!response.ok) {
        setError(t("saveError"));
        return;
      }
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#111827]">{ticket.subject}</h3>
          <p className="mt-1 text-xs text-[#66736d]">
            {ticket.user.name} · {ticket.vendor?.shopName ?? t("customerTicket")} · {ticket.createdAt}
          </p>
        </div>
        <div className="flex gap-2">
          <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
            {t(`priorities.${ticket.priority}`)}
          </span>
          <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#713f12]">
            {t(`ticketStatuses.${ticket.status}`)}
          </span>
        </div>
      </div>
      <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#f7f8f3] p-4 text-sm leading-6 text-[#344054]">
        {ticket.message}
      </p>
      <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr_auto]">
        <label className="text-xs font-semibold text-[#65736a]">
          {t("status")}
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as SupportStatus);
              setSuccess(false);
            }}
            className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] bg-white px-3 py-2 text-sm"
          >
            {(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map((value) => (
              <option key={value} value={value}>{t(`ticketStatuses.${value}`)}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-[#65736a]">
          {t("reply")}
          <textarea
            rows={2}
            maxLength={5000}
            value={reply}
            onChange={(event) => {
              setReply(event.target.value);
              setSuccess(false);
            }}
            className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="focus-ring self-end rounded-xl bg-[#111827] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? t("saving") : t("saveTicket")}
        </button>
      </form>
      {success && <InlineMessage>{t("ticketSaved")}</InlineMessage>}
      {error && <InlineError>{error}</InlineError>}
    </article>
  );
}

function FraudCard({ alert }: { alert: FraudRow }) {
  const t = useTranslations("AdminSupport");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function update(status: "REVIEWED" | "DISMISSED") {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/admin/fraud-alerts/${alert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        setError(t("saveError"));
        return;
      }
      setSuccess(status === "REVIEWED" ? t("alertReviewed") : t("alertDismissed"));
      router.refresh();
    } catch {
      setError(t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="soft-shadow rounded-3xl border border-rose-100 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#111827]">{t(`fraudStatuses.${alert.status}`)}</h3>
          <p className="mt-1 text-xs text-[#66736d]">
            {alert.chat.sender.name} · {alert.createdAt}
            {alert.chat.bookingId && <> · {t("bookingId")}: {alert.chat.bookingId}</>}
          </p>
        </div>
        <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
          {alert.reason === "PHONE_NUMBER"
            ? t("fraudReasons.PHONE_NUMBER")
            : alert.reason === "WHATSAPP_LINK"
              ? t("fraudReasons.WHATSAPP_LINK")
              : alert.reason === "UPI_ID"
                ? t("fraudReasons.UPI_ID")
                : alert.reason}
        </span>
      </div>
      <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-rose-50 p-4 text-sm leading-6 text-rose-950">
        {alert.chat.body}
      </p>
      {alert.status === "OPEN" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void update("REVIEWED")}
            className="focus-ring rounded-xl bg-[#111827] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            {t("markReviewed")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void update("DISMISSED")}
            className="focus-ring rounded-xl border border-[#dce3db] px-4 py-2 text-sm font-bold text-[#52645a] disabled:opacity-50"
          >
            {t("dismissAlert")}
          </button>
        </div>
      )}
      {success && <InlineMessage>{success}</InlineMessage>}
      {error && <InlineError>{error}</InlineError>}
    </article>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-7 text-center text-sm text-[#66736d]">
      {children}
    </p>
  );
}

function InlineMessage({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-3 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
      {children}
    </p>
  );
}

function InlineError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {children}
    </p>
  );
}
