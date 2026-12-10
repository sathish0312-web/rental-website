export function getDatabaseUrlForPrisma(
  value = process.env.DATABASE_URL,
): string | undefined {
  if (!value) return undefined;

  const url = new URL(value);
  if (
    url.hostname.endsWith(".pooler.supabase.com") &&
    url.port === "6543"
  ) {
    url.searchParams.set("pgbouncer", "true");
    url.searchParams.set("sslmode", "require");
  }
  return url.toString();
}
