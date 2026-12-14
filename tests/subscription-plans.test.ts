import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_SUBSCRIPTION_PLANS, getSubscriptionExpiry, getSubscriptionPrice } from "../src/lib/subscription-plans";

test("default monthly plan prices stay below ₹500 and annual amounts match the plans", () => {
  assert.deepEqual(
    DEFAULT_SUBSCRIPTION_PLANS.map((plan) => [
      plan.monthlyPrice,
      plan.annualPrice,
    ]),
    [
      [100, 999],
      [249, 2499],
      [449, 4499],
    ],
  );
  assert.ok(
    DEFAULT_SUBSCRIPTION_PLANS.every((plan) => plan.monthlyPrice < 500),
  );
});

test("selects the annual or monthly amount from the active billing cycle", () => {
  const plan = { monthlyPrice: 249, annualPrice: 2499 };
  assert.equal(getSubscriptionPrice(plan, "MONTHLY"), 249);
  assert.equal(getSubscriptionPrice(plan, "ANNUAL"), 2499);
});

test("subscription expiry clamps month-end dates instead of skipping a month", () => {
  const start = new Date("2027-01-31T12:00:00.000Z");
  assert.equal(
    getSubscriptionExpiry(start, "MONTHLY").getUTCDate(),
    28,
  );
  assert.equal(
    getSubscriptionExpiry(start, "MONTHLY").getUTCMonth(),
    1,
  );
});
