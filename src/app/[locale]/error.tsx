"use client";

import { useTranslations } from "next-intl";

export default function LocaleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("ErrorState");

  return (
    <main className="page-shell grid min-h-[65vh] place-items-center py-16">
      <section className="max-w-xl rounded-[32px] border border-[#e5e9e1] bg-white p-8 text-center shadow-xl shadow-[#111827]/5 sm:p-12">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#f0f3ee] text-2xl text-[#315140]">
          !
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#66736d]">
          {t("description")}
        </p>
        <button
          type="button"
          onClick={reset}
          className="focus-ring mt-7 rounded-full bg-[#111827] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#245642]"
        >
          {t("retry")}
        </button>
      </section>
    </main>
  );
}
