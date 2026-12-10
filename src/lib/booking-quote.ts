import { Prisma } from "@prisma/client";

export function calculateBookingQuote({
  dailyRent,
  securityDeposit,
  deliveryAvailable,
  deliveryFee,
  deliverySelected,
  rentalDays,
  commissionPercent,
}: {
  dailyRent: Prisma.Decimal;
  securityDeposit: Prisma.Decimal;
  deliveryAvailable: boolean;
  deliveryFee: Prisma.Decimal;
  deliverySelected: boolean;
  rentalDays: number;
  commissionPercent: Prisma.Decimal;
}) {
  const commissionRate = commissionPercent.toNumber();
  if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100) {
    throw new Error("Platform commission setting is outside the supported range.");
  }
  if (deliverySelected && !deliveryAvailable) {
    throw new Error("Delivery was selected for a listing without delivery.");
  }

  const dailyRentPaise = toPaise(dailyRent);
  const rentAmountPaise = dailyRentPaise * rentalDays;
  const depositAmountPaise = toPaise(securityDeposit);
  const deliveryAmountPaise = deliverySelected ? toPaise(deliveryFee) : 0;
  const commissionRateBasisPoints = Math.round(commissionRate * 100);
  const commissionAmountPaise = Math.round(
    (rentAmountPaise * commissionRateBasisPoints) / 10_000,
  );
  const vendorDirectAmountPaise =
    rentAmountPaise - commissionAmountPaise + deliveryAmountPaise;
  const totalPaise = commissionAmountPaise;

  for (const amount of [
    rentAmountPaise,
    depositAmountPaise,
    deliveryAmountPaise,
    commissionAmountPaise,
    vendorDirectAmountPaise,
    totalPaise,
  ]) {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error("The booking amount is outside the supported range.");
    }
  }

  return {
    rentAmountPaise,
    depositAmountPaise,
    deliveryAmountPaise,
    commissionAmountPaise,
    vendorDirectAmountPaise,
    totalPaise,
    rentAmount: fromPaise(rentAmountPaise),
    depositAmount: fromPaise(depositAmountPaise),
    deliveryAmount: fromPaise(deliveryAmountPaise),
    commissionAmount: fromPaise(commissionAmountPaise),
    vendorPayoutAmount: fromPaise(vendorDirectAmountPaise),
    vendorDirectAmount: fromPaise(vendorDirectAmountPaise),
    totalAmount: fromPaise(totalPaise),
  };
}

function toPaise(amount: Prisma.Decimal) {
  const value = amount.mul(100).toDecimalPlaces(0).toNumber();
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("A product price is outside the supported range.");
  }
  return value;
}

function fromPaise(amount: number) {
  return new Prisma.Decimal(amount).div(100);
}
