"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type Plan = {
  id: string;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  maxActiveListings: number | null;
  commissionPct: number;
};

export function AdminSubscriptionPlans({ plans }: { plans: Plan[] }) {
  const t = useTranslations("AdminSubscriptionPlans");
  const router = useRouter();
  const [values, setValues] = useState(plans);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function update<K extends keyof Plan>(
    id: string,
    key: K,
    value: Plan[K],
  ) {
    setValues((current) =>
      current.map((plan) => (plan.id === id ? { ...plan, [key]: value } : plan)),
    );
    setSaved(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/cms/subscription-plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plans: values }),
      });
      if (!response.ok) {
        setError(t("error"));
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError(t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold text-[#2c3540]">{t("title")}</h2>
      <p className="mt-1 text-sm text-[#66736d]">{t("description")}</p>
      <form onSubmit={save} className="mt-4 grid gap-4 lg:grid-cols-3">
        {values.map((plan) => (
          <article
            key={plan.id}
            className="rounded-2xl border border-[#dce7f0] bg-white p-5"
          >
            <h3 className="font-bold text-[#2c3540]">{plan.name}</h3>
            <label className="mt-4 block text-xs font-semibold text-[#52645a]">
              {t("monthlyPrice")}
              <input
                type="number"
                min="1"
                max="499.99"
                step="0.01"
                required
                value={plan.monthlyPrice}
                onChange={(event) =>
                  update(plan.id, "monthlyPrice", Number(event.target.value))
                }
                className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
              />
            </label>
            <label className="mt-3 block text-xs font-semibold text-[#52645a]">
              {t("annualPrice")}
              <input
                type="number"
                min="1"
                max="5999.88"
                step="0.01"
                required
                value={plan.annualPrice}
                onChange={(event) =>
                  update(plan.id, "annualPrice", Number(event.target.value))
                }
                className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
              />
            </label>
            <label className="mt-3 block text-xs font-semibold text-[#52645a]">
              {t("listingCap")}
              <input
                type="number"
                min="0"
                max="100000"
                step="1"
                value={plan.maxActiveListings ?? 0}
                onChange={(event) =>
                  update(
                    plan.id,
                    "maxActiveListings",
                    Number(event.target.value) || null,
                  )
                }
                className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
              />
              <span className="mt-1 block font-normal text-[#66736d]">
                {t("zeroUnlimited")}
              </span>
            </label>
            <label className="mt-3 block text-xs font-semibold text-[#52645a]">
              {t("commission")}
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                required
                value={plan.commissionPct}
                onChange={(event) =>
                  update(plan.id, "commissionPct", Number(event.target.value))
                }
                className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm"
              />
            </label>
          </article>
        ))}
        <div className="lg:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="focus-ring rounded-xl bg-[#2c3540] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? t("saving") : t("save")}
          </button>
          {saved && <p role="status" className="mt-3 text-sm text-emerald-700">{t("saved")}</p>}
          {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
        </div>
      </form>
    </section>
  );
}
