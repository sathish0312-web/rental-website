import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { calculateBookingQuote } from "../src/lib/booking-quote";

test("collects only the configured rent commission through NammaRent", () => {
  const quote = calculateBookingQuote({
    dailyRent: new Prisma.Decimal(1500),
    securityDeposit: new Prisma.Decimal(5000),
    deliveryAvailable: true,
    deliveryFee: new Prisma.Decimal(250),
    deliverySelected: true,
    rentalDays: 2,
    commissionPercent: new Prisma.Decimal(10),
  });

  assert.equal(quote.rentAmount.toNumber(), 3000);
  assert.equal(quote.commissionAmount.toNumber(), 300);
  assert.equal(quote.depositAmount.toNumber(), 5000);
  assert.equal(quote.deliveryAmount.toNumber(), 250);
  assert.equal(quote.totalPaise, 30000);
  assert.equal(quote.totalAmount.toNumber(), 300);
  assert.equal(quote.vendorDirectAmount.toNumber(), 2950);
});
