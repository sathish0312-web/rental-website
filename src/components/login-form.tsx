"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";

type Props = {
  accountType: "admin" | "marketplace";
  initialAccountType?: "customer" | "vendor";
  lockedAccountType?: "customer" | "vendor";
};

export function LoginForm({
  accountType,
  initialAccountType = "customer",
  lockedAccountType,
}: Props) {
  const t = useTranslations("Login");
  const router = useRouter();
  const [marketplaceAccountType, setMarketplaceAccountType] =
    useState(initialAccountType);
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [codeSent, setCodeSent] = useState(false);
  const [debugCode, setDebugCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const loginAccountType =
    accountType === "marketplace"
      ? lockedAccountType ?? marketplaceAccountType
      : "admin";

  async function requestCode(mobile: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile }),
      });
      const result = (await response.json()) as {
        error?: string;
        errorCode?: string;
        debugOtp?: string;
      };
      if (!response.ok) {
        const errorKeys: Record<string, string> = {
          INVALID_MOBILE: "otpInvalidMobile",
          WAIT_BEFORE_RETRY: "otpWait",
          RATE_LIMITED: "otpRateLimited",
          OTP_NOT_CONFIGURED: "otpNotConfigured",
        };
        setError(
          result.errorCode
            ? t(errorKeys[result.errorCode] ?? "otpError")
            : t("otpError"),
        );
        return;
      }
      setCodeSent(true);
      setDebugCode(result.debugOtp ?? "");
    } catch {
      setError(t("serverError"));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    const login = String(formData.get("login") ?? "").trim();
    const credential =
      mode === "password"
        ? { password: String(formData.get("password") ?? "") }
        : { otp: String(formData.get("otp") ?? "") };

    try {
      const callbackUrl = new URLSearchParams(window.location.search).get(
        "callbackUrl",
      );
      const defaultCallback =
        loginAccountType === "admin"
          ? "/admin/dashboard"
          : loginAccountType === "vendor"
            ? "/vendor/dashboard"
            : "/";
      const result = await signIn("credentials", {
        redirect: false,
        login,
        accountType: loginAccountType,
        ...credential,
        callbackUrl: callbackUrl ?? defaultCallback,
      });
      if (result?.ok) {
        router.refresh();
        window.location.assign(result.url ?? "/");
      } else {
        setError(t("invalidCredentials"));
      }
    } catch {
      setError(t("serverError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className={`mt-7 space-y-4 ${
        accountType === "marketplace"
          ? "customer-form customer-form-grid"
          : "admin-login-form"
      }`}
    >
      {accountType === "marketplace" && !lockedAccountType && (
        <div>
          <p className="customer-field-label mb-2 text-sm font-semibold">
            {t("accountType")}
          </p>
          <div
            role="group"
            aria-label={t("accountType")}
            className="customer-account-switch grid grid-cols-2 gap-2 rounded-xl p-1"
          >
            {(["customer", "vendor"] as const).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={marketplaceAccountType === type}
                onClick={() => {
                  setMarketplaceAccountType(type);
                  setError("");
                  setCodeSent(false);
                  setDebugCode("");
                }}
                className={`customer-account-option focus-ring rounded-lg px-3 py-2.5 text-sm font-semibold ${
                  marketplaceAccountType === type
                    ? "bg-white text-[#111827] shadow-sm"
                    : "text-[#748178]"
                }`}
              >
                {type === "customer" ? t("customerAccount") : t("vendorAccount")}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="customer-mode-switch flex rounded-xl p-1">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError("");
          }}
          className={`customer-mode-option flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold ${
            mode === "password"
              ? "bg-white text-[#111827] shadow-sm"
              : "text-[#748178]"
          }`}
        >
          {t("usePassword")}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("otp");
            setError("");
          }}
          className={`customer-mode-option flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold ${
            mode === "otp"
              ? "bg-white text-[#111827] shadow-sm"
              : "text-[#748178]"
          }`}
        >
          {t("useOtp")}
        </button>
      </div>

      <label className="customer-field block text-sm font-semibold">
        {mode === "password" ? t("mobileOrEmail") : t("mobile")}
        <input
          name="login"
          type={mode === "password" ? "text" : "tel"}
          autoComplete={mode === "password" ? "username" : "tel"}
          required
          className="customer-input mt-2 w-full"
        />
      </label>

      {mode === "password" ? (
        <label className="customer-field block text-sm font-semibold">
          <span>{t("password")}</span>
          <span className="customer-password-control mt-2">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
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
      ) : (
        <>
          {codeSent && (
            <p className="customer-status customer-status--success rounded-xl px-4 py-3 text-sm">
              {t("codeSent")}
            </p>
          )}
          {debugCode && process.env.NODE_ENV !== "production" && (
            <p className="customer-status customer-status--info rounded-xl px-4 py-3 text-sm">
              {t("devCode")}: <strong className="font-mono">{debugCode}</strong>
            </p>
          )}
          {codeSent && (
            <label className="customer-field block text-sm font-semibold">
              {t("otp")}
              <input
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                className="customer-input mt-2 w-full tracking-[0.2em]"
              />
            </label>
          )}
        </>
      )}

      {error && (
        <p
          role="alert"
          className="customer-status customer-status--error rounded-xl px-4 py-3 text-sm"
        >
          {error}
        </p>
      )}

      {mode === "otp" && !codeSent ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const mobile = (
              document.querySelector<HTMLInputElement>('input[name="login"]')
                ?.value ?? ""
            ).trim();
            void requestCode(mobile);
          }}
          className="customer-primary-button focus-ring w-full rounded-xl px-5 py-3.5 font-bold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <span className="inline-flex items-center justify-center gap-2">
              <span className="customer-spinner" aria-hidden="true" />
              {t("sendCode")}
            </span>
          ) : (
            t("sendCode")
          )}
        </button>
      ) : (
        <button
          type="submit"
          disabled={busy}
          className="customer-primary-button focus-ring w-full rounded-xl px-5 py-3.5 font-bold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? (
            <span className="inline-flex items-center justify-center gap-2">
              <span className="customer-spinner" aria-hidden="true" />
              {t("signIn")}
            </span>
          ) : (
            t("signIn")
          )}
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        {accountType === "marketplace" ? (
          <div className="flex flex-wrap gap-4">
            <Link
              href={
                loginAccountType === "vendor"
                  ? "/vendor/register"
                  : "/customer/register"
              }
              className="font-semibold text-[#315f49] underline-offset-4 hover:underline"
            >
              {loginAccountType === "vendor"
                ? t("registerVendor")
                : t("registerLink")}
            </Link>
            {!lockedAccountType && (
              <Link
                href="/admin/login"
                className="font-semibold text-[#315f49] underline-offset-4 hover:underline"
              >
                {t("adminPortal")}
              </Link>
            )}
          </div>
        ) : (
          <Link
            href="/"
            className="font-semibold text-[#315f49] underline-offset-4 hover:underline"
          >
            {t("returnHome")}
          </Link>
        )}
      </div>
    </form>
  );
}
