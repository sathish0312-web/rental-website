"use client";

import { FormEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { districts } from "@/lib/districts";

export function VendorRegistrationForm() {
  const t = useTranslations("VendorRegistration");
  const districtT = useTranslations("Districts");
  const [payoutMethod, setPayoutMethod] = useState<"UPI" | "BANK">("UPI");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/vendor/register", {
        method: "POST",
        body: new FormData(event.currentTarget),
      });
      const result = (await response.json()) as {
        errorCode?: string;
        fields?: string[];
      };
      if (!response.ok) {
        if (result.errorCode === "INVALID_FORM") {
          const fieldLabels: Record<string, string> = {
            ownerName: t("ownerName"),
            shopName: t("shopName"),
            email: t("email"),
            mobile: t("mobile"),
            password: t("password"),
            district: t("district"),
            area: t("area"),
            streetAddress: t("streetAddress"),
            certificateType: t("certificateType"),
            identityType: t("identityType"),
            identityNumber: t("identityNumber"),
            payoutMethod: t("payoutMethod"),
            payoutUpi: t("upi"),
            bankName: t("bankName"),
            bankAccount: t("accountNumber"),
            ifsc: t("ifsc"),
            rightsAgreement: t("rightsAgreement"),
          };
          const invalidFields = (result.fields ?? [])
            .map((field) => fieldLabels[field])
            .filter(Boolean);
          setError(
            invalidFields.length
              ? t("errorInvalidForm", { fields: invalidFields.join(", ") })
              : t("errorInvalidFormFallback"),
          );
          return;
        }
        const errorKeys: Record<string, string> = {
          INVALID_UPLOAD: "errorInvalidUpload",
          ACCOUNT_EXISTS: "errorAccountExists",
          PAYOUT_ENCRYPTION_NOT_CONFIGURED: "errorEncryptionMissing",
          DATABASE_UNAVAILABLE: "errorDatabaseUnavailable",
        };
        setError(t(errorKeys[result.errorCode ?? ""] ?? "errorDefault"));
        return;
      }
      setSubmitted(true);
    } catch {
      setError(t("errorServer"));
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="mt-8 rounded-2xl bg-[#eef5e5] p-6">
        <div className="grid size-11 place-items-center rounded-xl bg-[#ffc928] text-xl text-[#111827]">
          ✓
        </div>
        <h2 className="mt-4 text-xl font-bold">{t("successTitle")}</h2>
        <p className="mt-2 text-sm leading-6 text-[#52645a]">
          {t("successDescription")}
        </p>
        <Link
          href="/vendor/login"
          className="focus-ring mt-5 inline-flex rounded-full bg-[#111827] px-5 py-3 text-sm font-bold text-white"
        >
          {t("goToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-8">
      <section>
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#52645a]">
          {t("ownerName")} & {t("shopName")}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField name="ownerName" label={t("ownerName")} autoComplete="name" />
          <TextField name="shopName" label={t("shopName")} />
          <TextField name="email" label={t("email")} type="email" autoComplete="email" />
          <TextField name="mobile" label={t("mobile")} type="tel" autoComplete="tel" />
          <TextField
            name="password"
            label={t("password")}
            type="password"
            autoComplete="new-password"
            minLength={12}
          />
          <label className="block text-sm font-semibold text-[#3d4c43]">
            {t("district")}
            <select
              name="district"
              required
              defaultValue=""
              className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
            >
              <option value="" disabled>
                {t("district")}
              </option>
              {districts.map((district) => (
                <option value={district.value} key={district.value}>
                  {districtT(district.value)}
                </option>
              ))}
            </select>
          </label>
          <TextField name="area" label={t("area")} />
          <TextField
            name="streetAddress"
            label={t("streetAddress")}
            className="sm:col-span-2"
          />
        </div>
      </section>

      <section className="border-t border-[#edf0eb] pt-7">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#52645a]">
          {t("payoutMethod")}
        </h2>
        <div className="mt-4 flex gap-3">
          {(["UPI", "BANK"] as const).map((method) => (
            <label
              key={method}
              className={`flex-1 cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold ${
                payoutMethod === method
                  ? "border-[#315f49] bg-[#eef5e5] text-[#315140]"
                  : "border-[#dce3db] text-[#66736d]"
              }`}
            >
              <input
                type="radio"
                name="payoutMethod"
                value={method}
                checked={payoutMethod === method}
                onChange={() => setPayoutMethod(method)}
                className="sr-only"
              />
              {method === "UPI" ? t("upi") : t("bank")}
            </label>
          ))}
        </div>
        {payoutMethod === "UPI" ? (
          <TextField name="payoutUpi" label={t("upi")} className="mt-4" />
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField name="bankName" label={t("bankName")} />
            <TextField name="bankAccount" label={t("accountNumber")} />
            <TextField name="ifsc" label={t("ifsc")} className="sm:col-span-2" />
          </div>
        )}
        <p className="mt-3 text-xs leading-5 text-[#77847c]">
          {t("privacyNote")}
        </p>
      </section>

      <section className="border-t border-[#edf0eb] pt-7">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#52645a]">
          {t("businessDocument")}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-[#3d4c43]">
            {t("certificateType")}
            <select
              name="certificateType"
              className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
            >
              <option value="RENTAL_CERTIFICATE">{t("rentalCertificate")}</option>
              <option value="TRADE_LICENSE">{t("tradeLicense")}</option>
            </select>
          </label>
          <FileField name="businessDocument" label={t("businessDocument")} />
          <label className="block text-sm font-semibold text-[#3d4c43]">
            {t("identityType")}
            <select
              name="identityType"
              className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
            >
              <option value="AADHAAR">{t("aadhaar")}</option>
              <option value="PAN">{t("pan")}</option>
            </select>
          </label>
          <TextField name="identityNumber" label={t("identityNumber")} autoComplete="off" />
          <FileField name="identityDocument" label={t("identityDocument")} />
        </div>
      </section>

      <section className="border-t border-[#edf0eb] pt-7">
        <label className="flex items-start gap-3 text-sm leading-6 text-[#536159]">
          <input
            type="checkbox"
            name="rightsAgreement"
            value="true"
            required
            className="mt-1 size-4 accent-[#315f49]"
          />
          {t("rightsAgreement")}
        </label>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="focus-ring w-full rounded-xl bg-[#111827] px-5 py-4 font-bold text-white transition hover:bg-[#245642] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}

function TextField({
  name,
  label,
  type = "text",
  className = "",
  autoComplete,
  minLength,
}: {
  name: string;
  label: string;
  type?: string;
  className?: string;
  autoComplete?: string;
  minLength?: number;
}) {
  return (
    <label className={`block text-sm font-semibold text-[#3d4c43] ${className}`}>
      {label}
      <input
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        minLength={minLength}
        className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal"
      />
    </label>
  );
}

function FileField({ name, label }: { name: string; label: string }) {
  return (
    <label className="block text-sm font-semibold text-[#3d4c43]">
      {label}
      <input
        name={name}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        required
        className="focus-ring mt-2 block w-full rounded-xl border border-[#dce3db] bg-white px-3 py-2.5 text-xs font-normal text-[#66736d] file:mr-3 file:rounded-lg file:border-0 file:bg-[#eef5e5] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#315140]"
      />
    </label>
  );
}
