import assert from "node:assert/strict";
import test from "node:test";
import { isAdminHostAllowed } from "../src/lib/admin-host";

test("admin access requires the configured production host", () => {
  assert.equal(
    isAdminHostAllowed("admin.example.com", "admin.example.com", "production"),
    true,
  );
  assert.equal(
    isAdminHostAllowed("www.example.com", "admin.example.com", "production"),
    false,
  );
  assert.equal(isAdminHostAllowed("www.example.com", "", "production"), false);
  assert.equal(isAdminHostAllowed("localhost", "", "development"), true);
  assert.equal(
    isAdminHostAllowed("admin.example.com", "admin.example.com/login", "production"),
    false,
  );
});
