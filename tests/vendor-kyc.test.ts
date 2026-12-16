import assert from "node:assert/strict";
import test from "node:test";
import {
  getVendorKycListingFilter,
  hasApprovedVendorDocuments,
  isDevKycBypassEnabled,
  isVendorKycEligibleForListings,
} from "../src/lib/vendor-kyc";

test("development bypass allows pending review only and never bypasses production", () => {
  assert.equal(isDevKycBypassEnabled("development", "true"), true);
  assert.equal(isVendorKycEligibleForListings("PENDING", true), true);
  assert.equal(isVendorKycEligibleForListings("UNDER_REVIEW", true), true);
  assert.equal(isVendorKycEligibleForListings("APPROVED", true), true);
  assert.equal(isVendorKycEligibleForListings("REJECTED", true), false);
  assert.equal(isVendorKycEligibleForListings("SUSPENDED", true), false);
  assert.deepEqual(getVendorKycListingFilter(true), {
    kycStatus: { in: ["APPROVED", "PENDING", "UNDER_REVIEW"] },
  });

  const productionBypass = isDevKycBypassEnabled("production", "true");
  assert.equal(productionBypass, false);
  assert.equal(
    isVendorKycEligibleForListings("PENDING", productionBypass),
    false,
  );
  assert.deepEqual(getVendorKycListingFilter(productionBypass), {
    kycStatus: { in: ["APPROVED"] },
  });
});

test("development bypass is opt-in", () => {
  assert.equal(isDevKycBypassEnabled("development", undefined), false);
  assert.equal(isVendorKycEligibleForListings("PENDING", false), false);
});

test("vendor approval requires manually approved business and identity documents", () => {
  assert.equal(
    hasApprovedVendorDocuments([
      { type: "TRADE_LICENSE", reviewStatus: "PENDING" },
      { type: "AADHAAR", reviewStatus: "APPROVED" },
    ]),
    false,
  );
  assert.equal(
    hasApprovedVendorDocuments([
      { type: "TRADE_LICENSE", reviewStatus: "APPROVED" },
      { type: "AADHAAR", reviewStatus: "APPROVED" },
    ]),
    true,
  );
});
