"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";

type ProductRow = {
  id: string;
  title: string;
  brand: string;
  model: string;
  area: string;
  status: "DRAFT" | "ACTIVE" | "INACTIVE";
  availability: "AVAILABLE" | "RENTED_OUT" | "MAINTENANCE";
  dailyRent: number;
  securityDeposit: number;
  stock: number;
  categoryName: string;
};

export function VendorProducts({
  products,
  published,
}: {
  products: ProductRow[];
  published: boolean;
}) {
  const t = useTranslations("VendorProducts");
  return (
    <main className="page-shell py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>
        </div>
        <Link
          href="/vendor/list/step-1"
          className="focus-ring rounded-full bg-[#111827] px-5 py-3 text-center text-sm font-bold text-white"
        >
          + {t("addListing")}
        </Link>
      </div>

      {published && (
        <p role="status" className="mt-6 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
          {t("published")}
        </p>
      )}
      <div className="mt-8 grid gap-4">
        {products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#bdcbbf] bg-white p-10 text-center">
            <p className="text-lg font-bold">{t("emptyTitle")}</p>
            <p className="mt-2 text-sm text-[#66736d]">{t("emptyDescription")}</p>
          </div>
        ) : (
          products.map((product) => (
            <VendorProductRow key={product.id} product={product} />
          ))
        )}
      </div>
    </main>
  );
}

function VendorProductRow({ product }: { product: ProductRow }) {
  const t = useTranslations("VendorProducts");
  const router = useRouter();
  const [dailyRent, setDailyRent] = useState(String(product.dailyRent));
  const [deposit, setDeposit] = useState(String(product.securityDeposit));
  const [stock, setStock] = useState(String(product.stock));
  const [availability, setAvailability] = useState(product.availability);
  const [status, setStatus] = useState(product.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function update(values: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/vendor/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as {
        status?: ProductRow["status"];
        availability?: ProductRow["availability"];
        errorCode?: string;
      };
      if (!response.ok) {
        setError(
          result.errorCode === "LISTING_RIGHTS_REQUIRED"
            ? t("rightsRequired")
            : t("updateError"),
        );
        return;
      }
      if (result.status) setStatus(result.status);
      if (result.availability) setAvailability(result.availability);
      router.refresh();
    } catch {
      setError(t("updateError"));
    } finally {
      setBusy(false);
    }
  }

  function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void update({
      dailyRent: Number(dailyRent),
      securityDeposit: Number(deposit),
      stock: Number(stock),
    });
  }

  return (
    <article className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#718078]">
              {product.categoryName}
            </p>
            <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
              {t(status.toLowerCase())}
            </span>
          </div>
          <h2 className="mt-1 text-lg font-bold">{product.title}</h2>
          <p className="mt-1 text-sm text-[#7b887e]">
            {product.brand} · {product.model} · {product.area}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void update({ status: status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })
          }
          className="focus-ring h-fit rounded-full border border-[#dce3db] px-4 py-2 text-sm font-bold text-[#315140] disabled:opacity-50"
        >
          {status === "ACTIVE" ? t("deactivate") : t("activate")}
        </button>
      </div>

      <div className="mt-5 grid gap-4 border-t border-[#edf0eb] pt-5 md:grid-cols-[1fr_auto]">
        <form onSubmit={savePrice} className="grid gap-3 sm:grid-cols-3">
          <PriceField
            label={t("dailyRent")}
            value={dailyRent}
            onChange={setDailyRent}
          />
          <PriceField
            label={t("deposit")}
            value={deposit}
            onChange={setDeposit}
          />
          <PriceField
            label={t("stock")}
            value={stock}
            onChange={setStock}
            integer
          />
          <button
            type="submit"
            disabled={busy}
            className="focus-ring rounded-lg bg-[#111827] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 sm:col-span-3"
          >
            {t("saveChanges")}
          </button>
        </form>

        <label className="block text-sm font-semibold text-[#52645a]">
          {t("availability")}
          <select
            value={availability}
            disabled={busy}
            onChange={(event) => {
              const next = event.target.value as ProductRow["availability"];
              setAvailability(next);
              void update({ availability: next });
            }}
            className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] bg-white px-3 py-2 text-sm"
          >
            <option value="AVAILABLE">{t("available")}</option>
            <option value="RENTED_OUT">{t("rentedOut")}</option>
            <option value="MAINTENANCE">{t("maintenance")}</option>
          </select>
          <span className="mt-2 block text-xs text-[#7b887e]">
            {t("currentRate")}: {formatRupees(dailyRent)}
          </span>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
    </article>
  );
}

function PriceField({
  label,
  value,
  onChange,
  integer = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  integer?: boolean;
}) {
  return (
    <label className="block text-xs font-semibold text-[#65736a]">
      {label}
      <input
        type="number"
        min="0"
        step={integer ? "1" : "0.01"}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm text-[#17241f]"
      />
    </label>
  );
}
