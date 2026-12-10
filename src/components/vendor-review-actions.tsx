"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type Props = {
  vendorId: string;
  status: string;
  canApprove: boolean;
};

export function VendorReviewActions({ vendorId, status, canApprove }: Props) {
  const t = useTranslations("AdminVendors");
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function review(action: "APPROVE" | "REJECT" | "SUSPEND" | "RESTORE") {
    if ((action === "REJECT" || action === "SUSPEND") && !reason.trim()) {
      setMessage(t("reasonRequired"));
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/vendors/${vendorId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(result.error ?? t("error"));
        return;
      }
      setMessage(t("success"));
      setReason("");
      router.refresh();
    } catch {
      setMessage(t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-[#edf0eb] pt-4">
      <label className="block text-xs font-semibold text-[#536159]">
        {t("reviewReason")}
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm font-normal"
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        {status !== "APPROVED" && (
          <button
            type="button"
            disabled={busy || !canApprove}
            title={!canApprove ? t("reviewNote") : undefined}
            onClick={() =>
              void review(status === "SUSPENDED" ? "RESTORE" : "APPROVE")
            }
            className="focus-ring rounded-lg bg-[#111827] px-3.5 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {status === "SUSPENDED" ? t("restore") : t("approve")}
          </button>
        )}
        {status !== "REJECTED" && status !== "SUSPENDED" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void review("REJECT")}
            className="focus-ring rounded-lg border border-[#e7c4c0] px-3.5 py-2 text-xs font-bold text-[#9b473e] disabled:opacity-50"
          >
            {t("reject")}
          </button>
        )}
        {status === "APPROVED" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void review("SUSPEND")}
            className="focus-ring rounded-lg border border-[#e7c4c0] px-3.5 py-2 text-xs font-bold text-[#9b473e] disabled:opacity-50"
          >
            {t("suspend")}
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-3 text-xs font-medium text-[#52645a]">
          {message}
        </p>
      )}
    </div>
  );
}
