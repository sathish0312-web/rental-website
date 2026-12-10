"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";

type Props = {
  accountType: "customer" | "vendor";
};

export function LoginForm({ accountType }: Props) {
  const t = useTranslations("Login");
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [codeSent, setCodeSent] = useState(false);
  const [debugCode, setDebugCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
        accountType === "vendor" ? "/vendor/dashboard" : "/";
      const result = await signIn("credentials", {
        redirect: false,
        login,
        accountType,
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
    <form onSubmit={submit} className="mt-7 space-y-4">
      <div className="flex rounded-xl bg-[#f0f3ee] p-1">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError("");
          }}
          className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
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
          className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
            mode === "otp"
              ? "bg-white text-[#111827] shadow-sm"
              : "text-[#748178]"
          }`}
        >
          {t("useOtp")}
        </button>
      </div>

      <label className="block text-sm font-semibold text-[#3d4c43]">
        {mode === "password" ? t("mobileOrEmail") : t("mobile")}
        <input
          name="login"
          type={mode === "password" ? "text" : "tel"}
          autoComplete={mode === "password" ? "username" : "tel"}
          required
          className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal text-[#17241f]"
        />
      </label>

      {mode === "password" ? (
        <label className="block text-sm font-semibold text-[#3d4c43]">
          {t("password")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal text-[#17241f]"
          />
        </label>
      ) : (
        <>
          {codeSent && (
            <p className="rounded-xl bg-[#eef5e5] px-4 py-3 text-sm text-[#315140]">
              {t("codeSent")}
            </p>
          )}
          {debugCode && process.env.NODE_ENV !== "production" && (
            <p className="rounded-xl border border-dashed border-[#aabd9c] px-4 py-3 text-sm text-[#315140]">
              {t("devCode")}: <strong className="font-mono">{debugCode}</strong>
            </p>
          )}
          {codeSent && (
            <label className="block text-sm font-semibold text-[#3d4c43]">
              {t("otp")}
              <input
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal tracking-[0.2em] text-[#17241f]"
              />
            </label>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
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
          className="focus-ring w-full rounded-xl bg-[#111827] px-5 py-3.5 font-bold text-white transition hover:bg-[#245642] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "…" : t("sendCode")}
        </button>
      ) : (
        <button
          type="submit"
          disabled={busy}
          className="focus-ring w-full rounded-xl bg-[#111827] px-5 py-3.5 font-bold text-white transition hover:bg-[#245642] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "…" : t("signIn")}
        </button>
      )}

      <div className="flex items-center justify-between text-sm">
        <div className="flex flex-wrap gap-4">
          <Link
            href={accountType === "vendor" ? "/customer/login" : "/vendor/login"}
            className="font-semibold text-[#315f49] underline-offset-4 hover:underline"
          >
            {accountType === "vendor" ? t("customerLink") : t("vendorLink")}
          </Link>
          {accountType === "customer" && (
            <Link
              href="/customer/register"
              className="font-semibold text-[#315f49] underline-offset-4 hover:underline"
            >
              {t("registerLink")}
            </Link>
          )}
        </div>
        <span className="text-xs text-[#839087]">{t("adminNote")}</span>
      </div>
    </form>
  );
}
