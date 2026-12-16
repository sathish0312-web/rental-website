"use client";

import { FormEvent, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import {
  getCategoryIdentityFields,
  getCategorySpecificationFields,
} from "@/lib/category-specifications";
import { formatRupees } from "@/lib/currency";

type CategoryOption = {
  id: string;
  slug: string;
  name: string;
  nameTa: string;
  icon: string;
};

type SavedDraft = {
  id: string;
  currentStep: number;
  categoryId: string;
  updatedAt: string;
};

type Props = {
  step: number;
  locale: string;
  draftId?: string;
  draftData: Record<string, unknown>;
  categories: CategoryOption[];
  recentDrafts: SavedDraft[];
  kycApproved: boolean;
  kycBypassEnabled: boolean;
  kycBypassNotice: string;
  subscriptionActive: boolean;
  blockedMessage: string;
};

const stepNames = ["step-1", "step-2", "step-3", "step-4", "step-5", "step-6"];

export function VendorListingWizard({
  step,
  draftId,
  draftData,
  categories,
  recentDrafts,
  kycApproved,
  kycBypassEnabled,
  kycBypassNotice,
  subscriptionActive,
  blockedMessage,
}: Props) {
  const t = useTranslations("ListingWizard");
  const attributesT = useTranslations("CategoryAttributes");
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");

  function value(name: string) {
    const saved = draftData[name];
    return typeof saved === "string" || typeof saved === "number"
      ? String(saved)
      : "";
  }

  function attributeValue(name: string) {
    const specifications = draftData.categorySpecs;
    if (
      specifications &&
      typeof specifications === "object" &&
      !Array.isArray(specifications)
    ) {
      const saved = (specifications as Record<string, unknown>)[name];
      if (typeof saved === "string" || typeof saved === "number") {
        return String(saved);
      }
      if (typeof saved === "boolean") return String(saved);
    }
    return "";
  }

  function categoryName(category: CategoryOption) {
    return locale === "ta" ? category.nameTa : category.name;
  }

  async function createDraft(categoryId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vendor/listing-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId }),
      });
      const result = (await response.json()) as {
        id?: string;
        errorCode?: string;
      };
      if (!response.ok || !result.id) {
        setError(
          result.errorCode === "DATABASE_SCHEMA_OUT_OF_SYNC"
            ? t("databaseError")
            : result.errorCode === "CATEGORY_UNAVAILABLE"
              ? t("categoryUnavailable")
              : result.errorCode === "VENDOR_NOT_FOUND"
                ? t("vendorProfileMissing")
            : t("errorDefault"),
        );
        return;
      }
      router.push(`/vendor/list/step-2?draft=${result.id}`);
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function saveStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draftId) {
      setError(t("errorDefault"));
      return;
    }
    setBusy(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    let values: Record<string, unknown>;
    const draftCategory = categories.find(
      (category) => category.id === draftData.categoryId,
    );

    if (step === 2) {
      const modelYear = formData.get("modelYear");
      values = {
        title: formData.get("title"),
        brand: formData.get("brand") ?? "",
        model: formData.get("model") ?? "",
        modelYear: modelYear ? Number(modelYear) : null,
      };
    } else if (step === 3) {
      const categorySpecs = Object.fromEntries(
        getCategorySpecificationFields(draftCategory?.slug ?? "").map(
          (field) => [
            field.key,
            String(formData.get(`attribute_${field.key}`) ?? ""),
          ],
        ),
      );
      values = {
        condition: formData.get("condition"),
        specs: formData.get("specs") ?? "",
        categorySpecs,
        accessories: formData.get("accessories"),
      };
    } else if (step === 4) {
      values = {
        dailyRent: Number(formData.get("dailyRent")),
        securityDeposit: Number(formData.get("securityDeposit")),
        minRentalDays: Number(formData.get("minRentalDays")),
        stock: Number(formData.get("stock")),
      };
    } else {
      values = {
        area: formData.get("area"),
        deliveryAvailable: formData.get("deliveryAvailable") === "true",
        deliveryFee: Number(formData.get("deliveryFee") || 0),
      };
    }

    try {
      const response = await fetch(`/api/vendor/listing-drafts/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, values }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { errorCode?: string };
        setError(
          result.errorCode === "DATABASE_SCHEMA_OUT_OF_SYNC"
            ? t("databaseError")
            : result.errorCode === "CATEGORY_FIELDS_INVALID"
              ? t("categoryFieldsInvalid")
            : t("errorDefault"),
        );
        return;
      }

      if (step === 5) {
        const files = formData
          .getAll("photos")
          .filter((file): file is File => file instanceof File && file.size > 0);
        if (files.length > 0) {
          const photosForm = new FormData();
          for (const file of files) photosForm.append("photos", file);
          const photoResponse = await fetch(
            `/api/vendor/listing-drafts/${draftId}/photos`,
            { method: "POST", body: photosForm },
          );
          if (!photoResponse.ok) {
            const photoError = (await photoResponse.json()) as {
              errorCode?: string;
            };
            setError(
              photoError.errorCode === "DATABASE_SCHEMA_OUT_OF_SYNC"
                ? t("databaseError")
                : photoError.errorCode === "PHOTO_LIMIT"
                  ? t("photoLimit")
                  : t("photoError"),
            );
            return;
          }
        }
      }
      router.push(`/vendor/list/step-${step + 1}?draft=${draftId}`);
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(index: number) {
    if (!draftId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/vendor/listing-drafts/${draftId}/photos/${index}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const result = (await response.json()) as { errorCode?: string };
        setError(
          result.errorCode === "DATABASE_SCHEMA_OUT_OF_SYNC"
            ? t("databaseError")
            : t("photoError"),
        );
        return;
      }
      router.refresh();
    } catch {
      setError(t("photoError"));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!draftId) return;
    setBusy(true);
    setError("");
    setUpgradeRequired(false);
    try {
      const response = await fetch(
        `/api/vendor/listing-drafts/${draftId}/publish`,
        { method: "POST" },
      );
      const result = (await response.json()) as {
        errorCode?: string;
      };
      if (!response.ok) {
        setUpgradeRequired(result.errorCode === "LISTING_LIMIT_REACHED");
        setError(
          result.errorCode === "KYC_REQUIRED"
            ? t("kycRequired")
            : result.errorCode === "SUBSCRIPTION_REQUIRED"
              ? t("subscriptionRequired")
              : result.errorCode === "DATABASE_SCHEMA_OUT_OF_SYNC"
                ? t("databaseError")
              : result.errorCode === "LISTING_LIMIT_REACHED"
                ? t("listingLimitReached")
              : result.errorCode === "LISTING_INCOMPLETE"
                ? t("incomplete")
                : t("errorDefault"),
        );
        return;
      }
      setMessage(t("published"));
      router.push("/vendor/products?published=1");
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  const photoKeys = Array.isArray(draftData.photos)
    ? draftData.photos.filter(
        (photo): photo is string => typeof photo === "string",
      )
    : [];
  const canPublish = kycApproved && subscriptionActive;
  const selectedCategory = categories.find(
    (category) => category.id === draftData.categoryId,
  );

  return (
    <main className="page-shell py-12 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/vendor/dashboard"
          className="text-sm font-semibold text-[#315f49] underline-offset-4 hover:underline"
        >
          ← {t("back")}
        </Link>
        <section className="soft-shadow mt-5 rounded-[32px] border border-[#e5e9e1] bg-white p-6 sm:p-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
                {t("eyebrow")}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                {t("title")}
              </h1>
              <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>
            </div>
            <p className="text-sm font-bold text-[#52645a]">
              {t("stepLabel", { current: step })}
            </p>
          </div>

          {kycBypassEnabled && (
            <p
              role="status"
              className="mt-5 rounded-xl border border-[#e4c98f] bg-[#fff8e9] px-4 py-3 text-sm leading-6 text-[#725721]"
            >
              {kycBypassNotice}
            </p>
          )}

          <div className="mt-7 grid grid-cols-6 gap-2" aria-label="Listing progress">
            {stepNames.map((name, index) => (
              <div key={name}>
                <div
                  className={`h-1.5 rounded-full ${
                    index < step ? "bg-[#111827]" : "bg-[#e6ebe3]"
                  }`}
                />
                <p className="mt-2 hidden text-[10px] font-semibold text-[#849087] sm:block">
                  {t(name)}
                </p>
              </div>
            ))}
          </div>

          {step === 1 ? (
            <div className="listing-category-stage mt-8">
              <h2 className="text-xl font-bold">{t("chooseCategory")}</h2>
              {categories.length > 0 ? (
                <>
                  <div className="listing-category-grid mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {categories.map((category, index) => (
                      <button
                        key={category.id}
                        type="button"
                        disabled={busy}
                        aria-pressed={selectedCategoryId === category.id}
                        data-tone={["sage", "sky", "gold", "rose"][index % 4]}
                        data-selected={selectedCategoryId === category.id}
                        onClick={() => {
                          setSelectedCategoryId(category.id);
                          setError("");
                        }}
                        className="listing-category-card focus-ring disabled:opacity-50"
                      >
                        <span className="listing-category-card__icon" aria-hidden="true">
                          {category.icon}
                        </span>
                        <span className="listing-category-card__label">
                          {categoryName(category)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy || !selectedCategoryId}
                    onClick={() => void createDraft(selectedCategoryId)}
                    className="focus-ring mt-5 min-h-12 rounded-xl bg-[#243d36] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#315f49] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {busy ? t("saving") : t("continueCategory")}
                  </button>
                </>
              ) : (
                <div
                  role="alert"
                  className="mt-5 rounded-2xl border border-dashed border-[#d0d5dd] bg-[#f8fafc] p-6"
                >
                  <h3 className="font-bold text-[#111827]">
                    {t("noCategoriesTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#667085]">
                    {t("noCategoriesDescription")}
                  </p>
                  <Link
                    href="/vendor/support"
                    className="focus-ring mt-4 inline-flex rounded-lg bg-[#111827] px-4 py-2 text-sm font-semibold text-white"
                  >
                    {t("contactSupport")}
                  </Link>
                </div>
              )}
              {recentDrafts.length > 0 && (
                <div className="mt-8 border-t border-[#edf0eb] pt-6">
                  <h3 className="font-bold">{t("continueDraft")}</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {recentDrafts.map((draft) => {
                      const category = categories.find(
                        (item) => item.id === draft.categoryId,
                      );
                      const continueAt = Math.min(draft.currentStep, 6);
                      return (
                        <Link
                          key={draft.id}
                          href={`/vendor/list/step-${continueAt}?draft=${draft.id}`}
                          className="focus-ring rounded-xl border border-[#e2e8df] px-4 py-3 text-sm font-semibold hover:bg-[#f5f8f2]"
                        >
                          {category ? categoryName(category) : t("newListing")} ·{" "}
                          {t("stepLabel", { current: continueAt })}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-8">
              {selectedCategory && (
                <p className="mb-5 text-sm font-semibold text-[#52645a]">
                  {selectedCategory.icon} {categoryName(selectedCategory)}
                </p>
              )}

              {step < 6 ? (
                <form onSubmit={saveStep} className="space-y-5">
                  {step === 2 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField name="title" label={t("titleField")} defaultValue={value("title")} className="sm:col-span-2" />
                      {getCategoryIdentityFields(selectedCategory?.slug ?? "").map(
                        (field) => (
                          <CategoryAttributeInput
                            key={field.key}
                            name={field.key}
                            field={field}
                            label={attributesT(field.key)}
                            defaultValue={value(field.key)}
                            yesLabel={attributesT("yes")}
                            noLabel={attributesT("no")}
                            chooseLabel={attributesT("selectOption")}
                            optionalLabel={attributesT("optional")}
                          />
                        ),
                      )}
                    </div>
                  )}
                  {step === 3 && (
                    <div className="grid gap-4">
                      <label className="block text-sm font-semibold text-[#3d4c43]">
                        {t("condition")}
                        <select
                          name="condition"
                          defaultValue={value("condition") || "GOOD"}
                          className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
                        >
                          <option value="NEW">{t("newCondition")}</option>
                          <option value="LIKE_NEW">{t("likeNew")}</option>
                          <option value="GOOD">{t("good")}</option>
                          <option value="FAIR">{t("fair")}</option>
                        </select>
                      </label>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {getCategorySpecificationFields(
                          selectedCategory?.slug ?? "",
                        ).map((field) => (
                          <CategoryAttributeInput
                            key={field.key}
                            name={`attribute_${field.key}`}
                            field={field}
                            label={attributesT(field.key)}
                            defaultValue={attributeValue(field.key)}
                            yesLabel={attributesT("yes")}
                            noLabel={attributesT("no")}
                            chooseLabel={attributesT("selectOption")}
                            optionalLabel={attributesT("optional")}
                          />
                        ))}
                      </div>
                      <TextAreaField
                        name="specs"
                        label={t("additionalDetails")}
                        defaultValue={value("specs")}
                      />
                      <TextAreaField name="accessories" label={t("accessories")} defaultValue={value("accessories")} />
                    </div>
                  )}
                  {step === 4 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField name="dailyRent" label={t("dailyRent")} type="number" min="1" defaultValue={value("dailyRent")} />
                      <TextField name="securityDeposit" label={t("deposit")} type="number" min="0" defaultValue={value("securityDeposit")} />
                      <p className="text-xs leading-5 text-[#77847c] sm:col-span-2">{t("depositCollectionNote")}</p>
                      <TextField name="minRentalDays" label={t("minRentalDays")} type="number" min="1" defaultValue={value("minRentalDays") || "1"} />
                      <TextField name="stock" label={t("stock")} type="number" min="1" defaultValue={value("stock") || "1"} />
                    </div>
                  )}
                  {step === 5 && (
                    <div className="grid gap-4">
                      <TextField name="area" label={t("area")} defaultValue={value("area")} />
                      <p className="text-xs leading-5 text-[#77847c]">{t("areaOnly")}</p>
                      <label className="flex items-center gap-3 text-sm font-semibold text-[#3d4c43]">
                        <input
                          type="checkbox"
                          name="deliveryAvailable"
                          value="true"
                          defaultChecked={draftData.deliveryAvailable === true}
                          className="size-4 accent-[#315f49]"
                        />
                        {t("deliveryAvailable")}
                      </label>
                      <TextField name="deliveryFee" label={t("deliveryFee")} type="number" min="0" defaultValue={value("deliveryFee") || "0"} />
                      <p className="text-xs leading-5 text-[#77847c]">{t("deliveryCollectionNote")}</p>
                      <label className="block text-sm font-semibold text-[#3d4c43]">
                        {t("photos")}
                        <input
                          type="file"
                          name="photos"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="focus-ring mt-2 block w-full rounded-xl border border-[#dce3db] bg-white px-3 py-2.5 text-xs font-normal text-[#66736d] file:mr-3 file:rounded-lg file:border-0 file:bg-[#eef5e5] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#315140]"
                        />
                      </label>
                      <p className="text-xs text-[#77847c]">{t("photoHint")}</p>
                      {photoKeys.length > 0 && (
                        <div>
                          <p className="mb-2 text-sm font-semibold">{t("existingPhotos")}</p>
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                            {photoKeys.map((_, index) => (
                              <div key={`${index}`} className="relative">
                                <div
                                  role="img"
                                  aria-label={t("photos")}
                                  className="aspect-square rounded-xl bg-cover bg-center"
                                  style={{
                                    backgroundImage: `url(/api/vendor/listing-drafts/${draftId}/photos/${index})`,
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void removePhoto(index)}
                                  className="mt-1 text-xs font-semibold text-[#9b473e] underline-offset-2 hover:underline"
                                >
                                  {t("removePhoto")}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between gap-3 border-t border-[#edf0eb] pt-5">
                    <Link
                      href={`/vendor/list/step-${step - 1}?draft=${draftId}`}
                      className="focus-ring rounded-xl border border-[#dce3db] px-5 py-3 text-sm font-bold text-[#52645a]"
                    >
                      {t("back")}
                    </Link>
                    <button
                      type="submit"
                      disabled={busy}
                      className="focus-ring rounded-xl bg-[#111827] px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {busy ? t("saving") : t("saveContinue")}
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  <h2 className="text-xl font-bold">{t("preview")}</h2>
                  <div className="mt-5 grid gap-5 rounded-2xl bg-[#f5f7f2] p-5 sm:grid-cols-[1fr_auto]">
                    <div>
                      {(value("brand") || value("model") || value("modelYear")) && (
                        <p className="text-xs font-bold uppercase tracking-wide text-[#718078]">
                          {[value("brand"), value("model"), value("modelYear")]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                      <h3 className="mt-2 text-xl font-bold">{value("title")}</h3>
                      <p className="mt-2 text-sm text-[#66736d]">{value("area")}</p>
                      <p className="mt-3 text-xs text-[#7b887e]">{t("areaOnly")}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-sm text-[#66736d]">{t("rateLabel")}</p>
                      <p className="text-2xl font-extrabold text-[#111827]">
                        {formatRupees(value("dailyRent"))}
                      </p>
                    </div>
                    <div className="grid gap-3 text-sm sm:col-span-2 sm:grid-cols-3">
                      <PreviewValue label={t("depositLabel")} value={formatRupees(value("securityDeposit"))} />
                      <PreviewValue label={t("condition")} value={value("condition")} />
                      <PreviewValue label={t("stockLabel")} value={value("stock")} />
                      <PreviewValue
                        label={t("deliveryAvailable")}
                        value={draftData.deliveryAvailable ? t("deliveryYes") : t("deliveryNo")}
                      />
                      <PreviewValue
                        label={t("photos")}
                        value={String(photoKeys.length)}
                      />
                      <PreviewValue label={t("accessories")} value={value("accessories")} />
                      {getCategorySpecificationFields(
                        selectedCategory?.slug ?? "",
                      ).map((field) => {
                        const attribute = attributeValue(field.key);
                        if (!attribute) return null;
                        const displayValue =
                          field.kind === "boolean"
                            ? attributesT(attribute === "true" ? "yes" : "no")
                            : attribute;
                        return (
                          <PreviewValue
                            key={field.key}
                            label={attributesT(field.key)}
                            value={displayValue}
                          />
                        );
                      })}
                    </div>
                  </div>
                  {photoKeys.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {photoKeys.map((_, index) => (
                        <div
                          key={`${index}`}
                          role="img"
                          aria-label={t("photos")}
                          className="aspect-square rounded-xl bg-cover bg-center"
                          style={{
                            backgroundImage: `url(/api/vendor/listing-drafts/${draftId}/photos/${index})`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                  {!canPublish && (
                    <p className="mt-5 rounded-xl border border-[#e8ebdf] px-4 py-3 text-sm leading-6 text-[#66736d]">
                      {blockedMessage || t("publishBlocked")}
                    </p>
                  )}
                  <div className="mt-6 flex justify-between gap-3 border-t border-[#edf0eb] pt-5">
                    <Link
                      href={`/vendor/list/step-5?draft=${draftId}`}
                      className="focus-ring rounded-xl border border-[#dce3db] px-5 py-3 text-sm font-bold text-[#52645a]"
                    >
                      {t("back")}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void publish()}
                      disabled={busy || !canPublish}
                      className="focus-ring rounded-xl bg-[#111827] px-6 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy ? t("publishing") : t("publish")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {message && (
            <p role="status" className="mt-5 rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          )}
          {upgradeRequired && (
            <Link
              href="/vendor/subscription"
              className="focus-ring mt-3 inline-flex rounded-xl bg-[#ffd43b] px-5 py-3 text-sm font-bold text-[#2c3540]"
            >
              {t("upgradePlan")} →
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}

function TextField({
  name,
  label,
  type = "text",
  defaultValue,
  min,
  className = "",
}: {
  name: string;
  label: string;
  type?: string;
  defaultValue?: string | number;
  min?: string;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-semibold text-[#3d4c43] ${className}`}>
      {label}
      <input
        name={name}
        type={type}
        min={min}
        required
        defaultValue={defaultValue}
        className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal"
      />
    </label>
  );
}

function CategoryAttributeInput({
  name,
  field,
  label,
  defaultValue,
  yesLabel,
  noLabel,
  chooseLabel,
  optionalLabel,
}: {
  name: string;
  field: ReturnType<typeof getCategorySpecificationFields>[number];
  label: string;
  defaultValue: string;
  yesLabel: string;
  noLabel: string;
  chooseLabel: string;
  optionalLabel: string;
}) {
  return (
    <label className="block text-sm font-semibold text-[#3d4c43]">
      <span>
        {label}
        {!field.required && (
          <span className="ml-1 font-normal text-[#829087]">
            ({optionalLabel})
          </span>
        )}
      </span>
      {field.kind === "boolean" ? (
        <select
          name={name}
          required={field.required}
          defaultValue={defaultValue}
          className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
        >
          <option value="">{chooseLabel}</option>
          <option value="true">{yesLabel}</option>
          <option value="false">{noLabel}</option>
        </select>
      ) : (
        <input
          name={name}
          type={field.kind}
          required={field.required}
          min={field.min}
          max={
            field.key === "modelYear"
              ? new Date().getFullYear() + 1
              : field.max
          }
          step={
            field.kind === "number"
              ? field.integer === false
                ? "any"
                : 1
              : undefined
          }
          maxLength={field.kind === "text" ? 180 : undefined}
          defaultValue={defaultValue}
          className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
        />
      )}
    </label>
  );
}

function TextAreaField({
  name,
  label,
  defaultValue,
  minLength,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  minLength?: number;
}) {
  return (
    <label className="block text-sm font-semibold text-[#3d4c43]">
      {label}
      <textarea
        name={name}
        required={minLength !== undefined}
        minLength={minLength}
        defaultValue={defaultValue}
        rows={4}
        className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal"
      />
    </label>
  );
}

function PreviewValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-3">
      <p className="text-xs text-[#7b887e]">{label}</p>
      <p className="mt-1 font-semibold text-[#3d4c43]">{value || "—"}</p>
    </div>
  );
}
