"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

type CmsCategory = {
  id: string;
  slug: string;
  name: string;
  nameTa: string;
  description: string;
  icon: string;
  isVisible: boolean;
  sortOrder: number;
  productCount: number;
};

type BannerDraft = {
  title: string;
  titleTa: string;
  active: boolean;
};

type PlatformSettings = {
  commissionPercent: number;
  monthlySubscriptionFee: number;
  vendorLaunchPromoStartsAt: string;
  homepageBanners: BannerDraft[];
};

function errorKey(code?: string) {
  if (code === "CATEGORY_SLUG_EXISTS") return "duplicateSlug";
  if (code === "INVALID_CATEGORY") return "invalidCategory";
  if (code === "INVALID_SETTINGS") return "invalidSettings";
  return "saveError";
}

export function AdminCmsEditor({
  categories,
  settings,
}: {
  categories: CmsCategory[];
  settings: PlatformSettings;
}) {
  const t = useTranslations("AdminCms");
  return (
    <div className="mt-8 space-y-12">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">
              {t("categoriesTitle")}
            </h2>
            <p className="mt-1 text-sm text-[#66736d]">
              {t("categoriesDescription")}
            </p>
          </div>
          <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
            {t("categoryCount", { count: categories.length })}
          </span>
        </div>
        {categories.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-6 text-sm text-[#66736d]">
            {t("noCategories")}
          </p>
        ) : (
          <div className="mt-4 grid gap-4">
            {categories.map((category) => (
              <CategoryEditor key={category.id} category={category} />
            ))}
          </div>
        )}
        <CreateCategoryForm sortOrder={categories.length} />
      </section>

      <SettingsEditor settings={settings} />
    </div>
  );
}

function CategoryEditor({ category }: { category: CmsCategory }) {
  const t = useTranslations("AdminCms");
  const router = useRouter();
  const [values, setValues] = useState(category);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  function change<K extends keyof CmsCategory>(key: K, value: CmsCategory[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setSuccess(false);
  }

  async function save(nextValues = values) {
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch(`/api/admin/cms/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: nextValues.slug,
          name: nextValues.name,
          nameTa: nextValues.nameTa,
          description: nextValues.description,
          icon: nextValues.icon,
          isVisible: nextValues.isVisible,
          sortOrder: nextValues.sortOrder,
        }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(t(errorKey(result.errorCode)));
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-[#f3f5ef] text-2xl">
            {values.icon}
          </span>
          <div>
            <p className="font-bold text-[#111827]">{values.name}</p>
            <p className="text-xs text-[#66736d]">
              {values.productCount} · {t("products")}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const nextValues = { ...values, isVisible: !values.isVisible };
            setValues(nextValues);
            void save(nextValues);
          }}
          className={`focus-ring rounded-full px-4 py-2 text-xs font-bold ${
            values.isVisible
              ? "bg-[#e0efd8] text-[#315140]"
              : "bg-[#f3eadc] text-[#795a32]"
          } disabled:opacity-50`}
        >
          {values.isVisible ? t("hideCategory") : t("showCategory")}
        </button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <Field
          label={t("slug")}
          value={values.slug}
          onChange={(value) => change("slug", value)}
        />
        <Field
          label={t("nameEn")}
          value={values.name}
          onChange={(value) => change("name", value)}
        />
        <Field
          label={t("nameTa")}
          value={values.nameTa}
          onChange={(value) => change("nameTa", value)}
        />
        <Field
          label={t("icon")}
          value={values.icon}
          onChange={(value) => change("icon", value)}
        />
        <Field
          label={t("sortOrder")}
          type="number"
          value={String(values.sortOrder)}
          onChange={(value) => change("sortOrder", Number(value))}
        />
        <Field
          label={t("descriptionField")}
          value={values.description}
          onChange={(value) => change("description", value)}
        />
        <button
          type="submit"
          disabled={busy}
          className="focus-ring rounded-xl bg-[#111827] px-4 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-3"
        >
          {busy ? t("saving") : t("saveCategory")}
        </button>
      </form>
      {success && <StatusMessage>{t("saved")}</StatusMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </article>
  );
}

function CreateCategoryForm({ sortOrder }: { sortOrder: number }) {
  const t = useTranslations("AdminCms");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [values, setValues] = useState({
    slug: "",
    name: "",
    nameTa: "",
    description: "",
    icon: "📦",
  });
  const update = (key: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch("/api/admin/cms/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          isVisible: true,
          sortOrder,
        }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(t(errorKey(result.errorCode)));
        return;
      }
      setValues({
        slug: "",
        name: "",
        nameTa: "",
        description: "",
        icon: "📦",
      });
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-5 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-5">
      <summary className="cursor-pointer font-bold text-[#111827]">
        {t("addCategory")}
      </summary>
      <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t("slug")} value={values.slug} onChange={(value) => update("slug", value)} />
        <Field label={t("nameEn")} value={values.name} onChange={(value) => update("name", value)} />
        <Field label={t("nameTa")} value={values.nameTa} onChange={(value) => update("nameTa", value)} />
        <Field label={t("icon")} value={values.icon} onChange={(value) => update("icon", value)} />
        <Field label={t("descriptionField")} value={values.description} onChange={(value) => update("description", value)} />
        <button
          type="submit"
          disabled={busy}
          className="focus-ring self-end rounded-xl bg-[#111827] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? t("saving") : t("createCategory")}
        </button>
      </form>
      {success && <StatusMessage>{t("saved")}</StatusMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </details>
  );
}

function SettingsEditor({ settings }: { settings: PlatformSettings }) {
  const t = useTranslations("AdminCms");
  const router = useRouter();
  const [commissionPercent, setCommissionPercent] = useState(
    String(settings.commissionPercent),
  );
  const [subscriptionFee, setSubscriptionFee] = useState(
    String(settings.monthlySubscriptionFee),
  );
  const [promoStartsAt, setPromoStartsAt] = useState(
    settings.vendorLaunchPromoStartsAt,
  );
  const [banners, setBanners] = useState(settings.homepageBanners);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  function updateBanner(
    index: number,
    key: keyof BannerDraft,
    value: string | boolean,
  ) {
    setBanners((current) =>
      current.map((banner, currentIndex) =>
        currentIndex === index ? { ...banner, [key]: value } : banner,
      ),
    );
    setSuccess(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch("/api/admin/cms/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commissionPercent: Number(commissionPercent),
          monthlySubscriptionFee: Number(subscriptionFee),
          vendorLaunchPromoStartsAt: promoStartsAt || null,
          homepageBanners: banners,
        }),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(t(errorKey(result.errorCode)));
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
    <section>
      <div>
        <h2 className="text-xl font-bold text-[#111827]">{t("settingsTitle")}</h2>
        <p className="mt-1 text-sm text-[#66736d]">{t("settingsDescription")}</p>
      </div>
      <form
        onSubmit={save}
        className="soft-shadow mt-4 rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-7"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#52645a]">
            {t("commissionPercent")}
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              required
              value={commissionPercent}
              onChange={(event) => {
                setCommissionPercent(event.target.value);
                setSuccess(false);
              }}
              className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] px-3 py-2"
            />
          </label>
          <label className="text-sm font-semibold text-[#52645a]">
            {t("subscriptionFee")}
            <input
              type="number"
              min="1"
              max="499.99"
              step="0.01"
              required
              value={subscriptionFee}
              onChange={(event) => {
                setSubscriptionFee(event.target.value);
                setSuccess(false);
              }}
              className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] px-3 py-2"
            />
          </label>
        </div>

        <div className="mt-5 grid gap-3 rounded-2xl border border-[#e5e9e1] bg-[#f7f8f3] p-4 sm:grid-cols-[1fr_2fr] sm:items-end">
          <label className="text-sm font-semibold text-[#52645a]">
            {t("vendorLaunchPromoStartsAt")}
            <input
              type="date"
              value={promoStartsAt}
              onChange={(event) => {
                setPromoStartsAt(event.target.value);
                setSuccess(false);
              }}
              className="focus-ring mt-2 w-full rounded-lg border border-[#dce3db] bg-white px-3 py-2"
            />
          </label>
          <p className="text-sm leading-6 text-[#66736d]">
            {t("vendorLaunchPromoDescription")}
          </p>
        </div>

        <div className="mt-7 border-t border-[#edf0eb] pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#111827]">{t("bannersTitle")}</h3>
              <p className="mt-1 text-sm text-[#66736d]">{t("bannersDescription")}</p>
            </div>
            <button
              type="button"
              disabled={banners.length >= 5}
              onClick={() => {
                setBanners((current) => [
                  ...current,
                  { title: "", titleTa: "", active: true },
                ]);
                setSuccess(false);
              }}
              className="focus-ring rounded-full border border-[#dce3db] px-4 py-2 text-sm font-bold text-[#315140] disabled:opacity-50"
            >
              + {t("addBanner")}
            </button>
          </div>
          <div className="mt-4 grid gap-3">
            {banners.length === 0 ? (
              <p className="rounded-xl bg-[#f7f8f3] p-4 text-sm text-[#66736d]">
                {t("noBanners")}
              </p>
            ) : (
              banners.map((banner, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-2xl border border-[#e5e9e1] p-4 sm:grid-cols-[1fr_1fr_auto_auto]"
                >
                  <Field
                    label={t("bannerEn")}
                    value={banner.title}
                    onChange={(value) => updateBanner(index, "title", value)}
                  />
                  <Field
                    label={t("bannerTa")}
                    value={banner.titleTa}
                    onChange={(value) => updateBanner(index, "titleTa", value)}
                  />
                  <label className="flex items-center gap-2 text-sm font-semibold text-[#52645a]">
                    <input
                      type="checkbox"
                      checked={banner.active}
                      onChange={(event) =>
                        updateBanner(index, "active", event.target.checked)
                      }
                    />
                    {t("active")}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setBanners((current) =>
                        current.filter((_, currentIndex) => currentIndex !== index),
                      );
                      setSuccess(false);
                    }}
                    className="focus-ring rounded-lg px-3 py-2 text-sm font-bold text-rose-700"
                  >
                    {t("remove")}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="focus-ring mt-6 w-full rounded-xl bg-[#111827] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? t("saving") : t("saveSettings")}
        </button>
        {success && <StatusMessage>{t("saved")}</StatusMessage>}
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </form>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number";
}) {
  return (
    <label className="block text-xs font-semibold text-[#65736a]">
      {label}
      <input
        type={type}
        required
        min={type === "number" ? 0 : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="focus-ring mt-1.5 w-full rounded-lg border border-[#dce3db] px-3 py-2 text-sm text-[#17241f]"
      />
    </label>
  );
}

function StatusMessage({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-4 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
      {children}
    </p>
  );
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {children}
    </p>
  );
}
