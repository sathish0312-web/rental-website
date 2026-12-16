"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export function VendorDocumentReviewActions({
  vendorId,
  documentId,
}: {
  vendorId: string;
  documentId: string;
}) {
  const t = useTranslations("AdminVendors");
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function review(action: "APPROVE" | "REJECT") {
    if (action === "REJECT" && !reason.trim()) {
      setMessage(t("documentReasonRequired"));
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/vendors/${vendorId}/documents/${documentId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, reason }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(result.error ?? t("documentReviewError"));
        return;
      }
      router.refresh();
    } catch {
      setMessage(t("documentReviewError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <label className="block text-xs font-medium text-[#52645a]">
        {t("documentReviewReason")}
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          className="focus-ring mt-1 w-full rounded-lg border border-[#dce3db] px-2.5 py-2 text-xs font-normal"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void review("APPROVE")}
          className="focus-ring min-h-11 rounded-lg bg-[#315f49] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {t("approveDocument")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void review("REJECT")}
          className="focus-ring min-h-11 rounded-lg border border-[#e7c4c0] px-3 py-2 text-xs font-bold text-[#9b473e] disabled:opacity-50"
        >
          {t("rejectDocument")}
        </button>
      </div>
      {message && (
        <p role="status" className="text-xs font-medium text-[#9b473e]">
          {message}
        </p>
      )}
    </div>
  );
}
