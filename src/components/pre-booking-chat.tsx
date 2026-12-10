"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type Message = {
  id: string;
  customerId: string;
  senderId: string;
  senderName: string;
  customerName: string;
  body: string;
  createdAt: string;
};

type ChatRole = "CUSTOMER" | "VENDOR";

export function PreBookingChat({ productId }: { productId: string }) {
  const t = useTranslations("PreBookingChat");
  const locale = useLocale();
  const [messages, setMessages] = useState<Message[]>([]);
  const [viewerId, setViewerId] = useState("");
  const [viewerRole, setViewerRole] = useState<ChatRole | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadMessages = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/chat`, {
        cache: "no-store",
      });
      if (response.status === 401) {
        setAuthRequired(true);
        return;
      }
      const result = (await response.json()) as {
        viewerId?: string;
        viewerRole?: ChatRole;
        messages?: Message[];
        errorCode?: string;
      };
      if (!response.ok || !result.viewerId || !result.viewerRole || !result.messages) {
        setError(
          result.errorCode === "CHAT_ACCESS_DENIED"
            ? t("accessDenied")
            : t("loadError"),
        );
        return;
      }
      setAuthRequired(false);
      setViewerId(result.viewerId);
      setViewerRole(result.viewerRole);
      setMessages(result.messages);
      setSelectedCustomerId((current) => {
        if (
          current &&
          result.messages?.some((message) => message.customerId === current)
        ) {
          return current;
        }
        return result.viewerRole === "VENDOR"
          ? result.messages?.[0]?.customerId ?? ""
          : result.viewerId ?? "";
      });
    } catch {
      setError(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [productId, t]);

  useEffect(() => {
    let active = true;
    async function initializeConversation() {
      try {
        const response = await fetch(`/api/products/${productId}/chat`, {
          cache: "no-store",
        });
        if (!active) return;
        if (response.status === 401) {
          setAuthRequired(true);
          return;
        }
        const result = (await response.json()) as {
          viewerId?: string;
          viewerRole?: ChatRole;
          messages?: Message[];
          errorCode?: string;
        };
        if (
          !response.ok ||
          !result.viewerId ||
          !result.viewerRole ||
          !result.messages
        ) {
          setError(
            result.errorCode === "CHAT_ACCESS_DENIED"
              ? t("accessDenied")
              : t("loadError"),
          );
          return;
        }
        setAuthRequired(false);
        setViewerId(result.viewerId);
        setViewerRole(result.viewerRole);
        setMessages(result.messages);
        setSelectedCustomerId(
          result.viewerRole === "VENDOR"
            ? result.messages[0]?.customerId ?? ""
            : result.viewerId,
        );
      } catch {
        if (active) setError(t("loadError"));
      } finally {
        if (active) setLoading(false);
      }
    }

    void initializeConversation();
    return () => {
      active = false;
    };
  }, [productId, t]);

  const conversations = useMemo(() => {
    const seen = new Set<string>();
    return messages.filter((message) => {
      if (seen.has(message.customerId)) return false;
      seen.add(message.customerId);
      return true;
    });
  }, [messages]);
  const visibleMessages = messages.filter(
    (message) => message.customerId === selectedCustomerId,
  );
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "short", timeStyle: "short" },
  );

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!viewerRole) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/products/${productId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body,
          ...(viewerRole === "VENDOR"
            ? { customerId: selectedCustomerId }
            : {}),
        }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        if (result.errorCode === "MESSAGE_BLOCKED") {
          setNotice(t("blockedNotice"));
        } else if (result.errorCode === "CONVERSATION_NOT_FOUND") {
          setError(t("conversationUnavailable"));
        } else {
          setError(t("sendError"));
        }
        return;
      }
      setBody("");
      await loadMessages();
    } catch {
      setError(t("sendError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="chat"
      className="mt-7 rounded-2xl border border-[#e4e7ec] bg-white p-5 shadow-sm sm:p-6"
    >
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#667085]">
        {t("eyebrow")}
      </p>
      <h2 className="mt-2 text-xl font-bold text-[#111827]">{t("title")}</h2>
      <p className="mt-2 text-sm leading-6 text-[#475467]">{t("description")}</p>
      <p className="mt-3 rounded-xl bg-[#fff9df] px-4 py-3 text-xs leading-5 text-[#5b4710]">
        {t("safetyNotice")}
      </p>

      {authRequired ? (
        <div className="mt-5 rounded-xl bg-[#f7f8f3] p-4 text-sm text-[#475467]">
          {t("signInPrompt")}{" "}
          <Link
            href={`/customer/login?callbackUrl=${encodeURIComponent(`/product/${productId}#chat`)}`}
            className="font-bold text-[#315f49] underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </div>
      ) : loading ? (
        <p className="mt-5 text-sm text-[#66736d]">{t("loading")}</p>
      ) : error && !messages.length ? (
        <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : (
        <>
          {viewerRole === "VENDOR" && conversations.length > 0 && (
            <label className="mt-5 block text-sm font-semibold text-[#52645a]">
              {t("conversation")}
              <select
                value={selectedCustomerId}
                onChange={(event) => setSelectedCustomerId(event.target.value)}
                className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 text-sm"
              >
                {conversations.map((message) => (
                  <option key={message.customerId} value={message.customerId}>
                    {message.customerName}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div
            aria-live="polite"
            className="mt-5 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-[#f7f8f3] p-4"
          >
            {visibleMessages.length === 0 ? (
              <p className="text-sm text-[#66736d]">
                {viewerRole === "VENDOR" ? t("vendorEmpty") : t("customerEmpty")}
              </p>
            ) : (
              visibleMessages.map((message) => (
                <article
                  key={message.id}
                  className={`max-w-[90%] rounded-xl px-4 py-3 ${
                    message.senderId === viewerId
                      ? "ml-auto bg-[#111827] text-white"
                      : "bg-white text-[#344054]"
                  }`}
                >
                  <p className="text-xs font-bold">
                    {message.senderId === viewerId ? t("you") : message.senderName}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5">
                    {message.body}
                  </p>
                  <time className="mt-2 block text-right text-[10px] opacity-70">
                    {dateFormatter.format(new Date(message.createdAt))}
                  </time>
                </article>
              ))
            )}
          </div>

          {viewerRole === "CUSTOMER" ||
          (viewerRole === "VENDOR" && selectedCustomerId) ? (
            <form onSubmit={sendMessage} className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-[#52645a]">
                {t("messageLabel")}
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 text-sm font-normal text-[#17241f]"
                />
              </label>
              <button
                type="submit"
                disabled={busy || !body.trim()}
                className="focus-ring rounded-xl bg-[#111827] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? t("sending") : t("send")}
              </button>
            </form>
          ) : null}
          {notice && (
            <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
