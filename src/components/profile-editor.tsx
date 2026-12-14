"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { isProfilePhotoSizeValid } from "@/lib/profile-photo";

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

type Profile = {
  name: string;
  email: string;
  mobile: string;
  district: (typeof districts)[number];
  shopName?: string;
  area?: string;
  streetAddress?: string;
};

export function ProfileEditor({
  role,
  profile,
}: {
  role: "CUSTOMER" | "VENDOR";
  profile: Profile;
}) {
  const t = useTranslations("Profile");
  const districtT = useTranslations("Districts");
  const locale = useLocale();
  const router = useRouter();
  const [values, setValues] = useState(profile);
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("/api/profile/avatar");
  const photoPreviewUrl = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(
    () => () => {
      if (photoPreviewUrl.current) {
        URL.revokeObjectURL(photoPreviewUrl.current);
      }
    },
    [],
  );

  function selectPhoto(file: File | null) {
    if (photoPreviewUrl.current) {
      URL.revokeObjectURL(photoPreviewUrl.current);
    }
    photoPreviewUrl.current = file ? URL.createObjectURL(file) : null;
    setPhoto(file);
    setPreviewUrl(
      photoPreviewUrl.current ??
        `/api/profile/avatar?updated=${Date.now()}`,
    );
  }

  function onPhotoChange(input: HTMLInputElement) {
    const file = input.files?.[0] ?? null;
    if (file && !isProfilePhotoSizeValid(file.size)) {
      input.value = "";
      setError(t("photoError"));
      return;
    }
    setError("");
    selectPhoto(file);
  }

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      if (photo) {
        const formData = new FormData();
        formData.append("photo", photo);
        const photoResponse = await fetch("/api/profile/avatar", {
          method: "POST",
          body: formData,
        });
        if (!photoResponse.ok) {
          const result = (await photoResponse.json().catch(() => null)) as
            | { errorCode?: string }
            | null;
          setError(
            result?.errorCode === "INVALID_UPLOAD"
              ? t("photoError")
              : result?.errorCode === "PROFILE_PHOTO_STORAGE_UNAVAILABLE"
                ? t("photoStorageUnavailable")
                : result?.errorCode === "PROFILE_PHOTO_STORAGE_WRITE_FAILED"
                  ? t("photoStorageWriteFailed")
                  : result?.errorCode === "PROFILE_PHOTO_DATABASE_SAVE_FAILED"
                    ? t("photoDatabaseSaveFailed")
                    : t("photoServiceError"),
          );
          return;
        }
        window.dispatchEvent(new Event("rentbee:profile-photo-updated"));
      }

      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as { errorCode?: string };
      if (!response.ok) {
        setError(
          result.errorCode === "ACCOUNT_EXISTS"
            ? t("accountExists")
            : t("saveError"),
        );
        return;
      }
      if (photoPreviewUrl.current) {
        URL.revokeObjectURL(photoPreviewUrl.current);
        photoPreviewUrl.current = null;
      }
      setPhoto(null);
      setPreviewUrl(`/api/profile/avatar?updated=${Date.now()}`);
      setSaved(true);
      router.refresh();
    } catch {
      setError(t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell py-10 sm:py-14">
      <section className="mx-auto max-w-3xl rounded-[28px] border border-[#dce7f0] bg-white p-5 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#315f49]">
          {role === "VENDOR" ? t("vendorEyebrow") : t("customerEyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#2c3540]">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>

        <form onSubmit={save} className="mt-7 space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl bg-[#f4f7f9] p-4 sm:flex-row sm:items-center">
            <Image
              src={previewUrl}
              alt={t("profilePicture")}
              width={96}
              height={96}
              unoptimized
              onError={(event) => {
                event.currentTarget.src = "/profile-placeholder.svg";
              }}
              className="size-24 rounded-full border-2 border-white bg-[#dce7f0] object-cover shadow-sm"
            />
            <label className="block flex-1 text-sm font-semibold text-[#52645a]">
              {t("profilePicture")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => onPhotoChange(event.currentTarget)}
                className="focus-ring mt-2 block w-full rounded-xl border border-[#dce3db] bg-white px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#dce7f0] file:px-3 file:py-2 file:text-xs file:font-bold"
              />
              <span className="mt-1 block text-xs font-normal text-[#66736d]">
                {t("photoHint")}
              </span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("name")} value={values.name} onChange={(value) => update("name", value)} />
            <Field label={t("email")} type="email" value={values.email} onChange={(value) => update("email", value)} />
            <Field label={t("mobile")} type="tel" value={values.mobile} onChange={(value) => update("mobile", value)} />
            <label className="block text-sm font-semibold text-[#52645a]">
              {t("district")}
              <select
                value={values.district}
                onChange={(event) =>
                  update("district", event.target.value as Profile["district"])
                }
                className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] bg-white px-4 py-3 font-normal"
              >
                {districts.map((district) => (
                  <option key={district} value={district}>
                    {districtT(district)}
                  </option>
                ))}
              </select>
            </label>
            {role === "VENDOR" && (
              <>
                <Field label={t("shopName")} value={values.shopName ?? ""} onChange={(value) => update("shopName", value)} />
                <Field label={t("area")} value={values.area ?? ""} onChange={(value) => update("area", value)} />
                <Field label={t("streetAddress")} value={values.streetAddress ?? ""} onChange={(value) => update("streetAddress", value)} className="sm:col-span-2" />
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="focus-ring w-full rounded-xl bg-[#2c3540] px-5 py-3.5 text-sm font-bold text-white disabled:opacity-50 sm:w-auto"
          >
            {busy ? t("saving") : t("save")}
          </button>
          <div className="flex flex-col gap-3 border-t border-[#e5eaf0] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#2c3540]">
                {t("accountActions")}
              </h2>
              <p className="mt-1 text-xs text-[#66736d]">
                {t("logoutDescription")}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void signOut({ callbackUrl: `/${locale}/login` })
              }
              className="focus-ring rounded-xl border border-[#d7dfe7] px-4 py-2.5 text-sm font-bold text-[#2c3540] transition hover:border-[#9baab8] hover:bg-[#f4f7f9] disabled:opacity-50"
            >
              {t("logout")}
            </button>
          </div>
          {saved && <p role="status" className="text-sm text-emerald-700">{t("saved")}</p>}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </form>
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel";
  className?: string;
}) {
  return (
    <label className={`block text-sm font-semibold text-[#52645a] ${className}`}>
      {label}
      <input
        type={type}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="focus-ring mt-2 w-full rounded-xl border border-[#dce3db] px-4 py-3 font-normal"
      />
    </label>
  );
}
