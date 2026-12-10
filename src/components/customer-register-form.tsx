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
    <form onSubmit={submit} className="mt-7 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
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
            className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal text-[#17241f]"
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
            className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal text-[#17241f]"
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
        <Field
          label={t("password")}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
        />
      </div>
      <p className="rounded-xl bg-[#f7f8f3] px-4 py-3 text-xs leading-5 text-[#66736d]">
        {t("identityPrivacy")}
      </p>
      {success && (
        <p role="status" className="rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
          {t("registrationSuccess")}{" "}
          <Link
            href="/customer/login"
            className="font-bold underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || success}
        className="focus-ring w-full rounded-xl bg-[#111827] px-5 py-3.5 font-bold text-white transition hover:bg-[#245642] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? t("creating") : t("createAccount")}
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
    <label className="block text-sm font-semibold text-[#3d4c43]">
      {label}
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        minLength={minLength}
        maxLength={maxLength}
        className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal text-[#17241f]"
      />
    </label>
  );
}
