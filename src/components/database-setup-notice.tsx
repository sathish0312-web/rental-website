export function DatabaseSetupNotice({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="page-shell py-10 sm:py-14">
      <section
        role="alert"
        className="mx-auto max-w-3xl rounded-[24px] border border-[#e4e7ec] bg-white p-6 sm:p-8"
      >
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#667085]">
          Rent Bee
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101828]">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#475467]">{message}</p>
      </section>
    </main>
  );
}
