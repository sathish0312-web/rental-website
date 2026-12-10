import assert from "node:assert/strict";
import test from "node:test";
import { getDatabaseUrlForPrisma } from "../src/lib/database-url";

test("adds Supabase transaction-pooler Prisma parameters", () => {
  const url = getDatabaseUrlForPrisma(
    "postgresql://user:password@aws-1-ap-south-1.pooler.supabase.com:6543/postgres",
  );
  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("pgbouncer"), "true");
  assert.equal(parsed.searchParams.get("sslmode"), "require");
});

test("leaves non-transaction-pooler URLs unchanged", () => {
  const url = "postgresql://user:password@db.example.com:5432/postgres";
  assert.equal(getDatabaseUrlForPrisma(url), url);
});
