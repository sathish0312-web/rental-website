"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const districts = [
  "CHENNAI",
  "MADURAI",
  "COIMBATORE",
  "TIRUCHIRAPPALLI",
  "SALEM",
  "TIRUNELVELI",
  "ERODE",
  "VELLORE",
] as const;

export function CustomerRegisterForm() {
  const t = useTranslations("CustomerRegister");
  const districtT = useTranslations("Districts");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [identityType, setIdentityType] = useState<
    "AADHAAR" | "DRIVING_LICENSE"
  >("AADHAAR");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setSuccess(false);
    const formData = new FormData(event.currentTarget);
    const values = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      mobile: String(formData.get("mobile") ?? ""),
      password: String(formData.get("password") ?? ""),
      district: String(formData.get("district") ?? ""),
      identityType,
      identityNumber: String(formData.get("identityNumber") ?? ""),
    };

    try {
      const response = await fetch("/api/customer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        const key =
          result.errorCode === "ACCOUNT_EXISTS"
            ? "accountExists"
            : result.errorCode === "DATABASE_UNAVAILABLE"
              ? "databaseUnavailable"
              : result.errorCode === "INVALID_REGISTRATION"
                ? "invalidForm"
                : "errorDefault";
        setError(t(key));
        return;
      }
      setSuccess(true);
      form.reset();
    } catch {
      setError(t("errorDefault"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="customer-form mt-7 space-y-4">
      <div className="customer-form-grid grid gap-4 sm:grid-cols-2">
        <Field label={t("name")} name="name" autoComplete="name" />
        <Field
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
        />
        <Field
          label={t("mobile")}
          name="mobile"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
        />
        <label className="block text-sm font-semibold text-[#3d4c43]">
          {t("district")}
          <select
            name="district"
            required
            defaultValue=""
            className="customer-input mt-2 w-full"
          >
            <option value="" disabled>{t("chooseDistrict")}</option>
            {districts.map((district) => (
              <option key={district} value={district}>
                {districtT(district)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#3d4c43]">
          {t("identityType")}
          <select
            value={identityType}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "AADHAAR" || value === "DRIVING_LICENSE") {
                setIdentityType(value);
              }
            }}
            className="customer-input mt-2 w-full"
          >
            <option value="AADHAAR">{t("aadhaar")}</option>
            <option value="DRIVING_LICENSE">{t("drivingLicense")}</option>
          </select>
        </label>
        <Field
          label={t("identityNumber")}
          name="identityNumber"
          autoComplete="off"
          maxLength={24}
        />
        <label className="customer-field block text-sm font-semibold">
          <span>{t("password")}</span>
          <span className="customer-password-control mt-2">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              className="customer-input w-full pr-20"
            />
            <button
              type="button"
              className="customer-password-toggle"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {t(showPassword ? "hidePassword" : "showPassword")}
            </button>
          </span>
        </label>
      </div>
      <p className="customer-privacy-note rounded-xl px-4 py-3 text-xs leading-5">
        {t("identityPrivacy")}
      </p>
      {success && (
        <p
          role="status"
          aria-live="polite"
          className="customer-status customer-status--success rounded-xl px-4 py-3 text-sm"
        >
          {t("registrationSuccess")}{" "}
          <Link
            href="/login?accountType=customer"
            className="font-bold underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="customer-status customer-status--error rounded-xl px-4 py-3 text-sm"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || success}
        className="customer-primary-button focus-ring w-full rounded-xl px-5 py-3.5 font-bold disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? (
          <span className="inline-flex items-center justify-center gap-2">
            <span className="customer-spinner" aria-hidden="true" />
            {t("creating")}
          </span>
        ) : (
          t("createAccount")
        )}
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  placeholder,
  minLength,
  maxLength,
}: {
  label: string;
  name: string;
  type?: "text" | "email" | "tel" | "password";
  autoComplete?: string;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
}) {
  return (
    <label className="customer-field block text-sm font-semibold">
      {label}
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        minLength={minLength}
        maxLength={maxLength}
        className="customer-input mt-2 w-full"
      />
    </label>
  );
}
