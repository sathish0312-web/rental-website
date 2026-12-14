"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type Props = {
  vendorId: string;
  active: boolean;
};

type ErrorCode =
  | "SUBSCRIPTION_ALREADY_ACTIVE"
  | "SUBSCRIPTION_NOT_ACTIVE"
  | "PLAN_NOT_FOUND"
  | "PAYMENT_PENDING"
  | "SUBSCRIPTION_STATE_CHANGED";

const errorMessages: Record<ErrorCode, "subscriptionActiveConflict" | "subscriptionNotActive" | "subscriptionPlanMissing" | "subscriptionPaymentPending" | "subscriptionStateChanged"> = {
  SUBSCRIPTION_ALREADY_ACTIVE: "subscriptionActiveConflict",
  SUBSCRIPTION_NOT_ACTIVE: "subscriptionNotActive",
  PLAN_NOT_FOUND: "subscriptionPlanMissing",
  PAYMENT_PENDING: "subscriptionPaymentPending",
  SUBSCRIPTION_STATE_CHANGED: "subscriptionStateChanged",
};

function isErrorCode(value: string): value is ErrorCode {
  return value in errorMessages;
}

export function AdminSubscriptionActions({ vendorId, active }: Props) {
  const t = useTranslations("AdminVendors");
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function updateSubscription(action: "GRANT" | "EXTEND" | "REVOKE") {
    if (reason.trim().length < 5) {
      setMessage(t("subscriptionReasonRequired"));
      return;
    }
    if (!window.confirm(t(action === "REVOKE" ? "subscriptionRevokeConfirm" : "subscriptionConfirm"))) return;

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/vendors/${vendorId}/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, action }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        const translationKey =
          result.errorCode && isErrorCode(result.errorCode)
            ? errorMessages[result.errorCode]
            : "subscriptionError";
        setMessage(t(translationKey));
        return;
      }

      setMessage(t(action === "REVOKE" ? "subscriptionRevoked" : action === "EXTEND" ? "subscriptionExtended" : "subscriptionSuccess"));
      setReason("");
      router.refresh();
    } catch {
      setMessage(t("subscriptionError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t border-[#edf0eb] pt-4">
      <h3 className="text-sm font-bold text-[#34454c]">
        {t(active ? "subscriptionManageTitle" : "subscriptionGrantTitle")}
      </h3>
      <p className="mt-1 text-xs leading-5 text-[#66736d]">
        {t("subscriptionGrantDescription")}
      </p>
      <label className="mt-3 block text-xs font-semibold text-[#536159]">
        {t("subscriptionGrantReason")}
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          rows={2}
          className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm font-normal"
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void updateSubscription(active ? "EXTEND" : "GRANT")}
          className="focus-ring rounded-lg bg-[#102b38] px-3.5 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? t("subscriptionGranting") : t(active ? "extendSubscription" : "grantSubscription")}
        </button>
        {active && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void updateSubscription("REVOKE")}
            className="focus-ring rounded-lg border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700 disabled:opacity-50"
          >
            {t("revokeSubscription")}
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-3 text-xs font-medium text-[#52645a]">
          {message}
        </p>
      )}
    </section>
  );
}
