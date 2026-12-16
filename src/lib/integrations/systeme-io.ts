import { prisma } from "@/lib/prisma";

export type BookingLeadEvent = "booking.created" | "booking.paid";

type BookingAutomationSettings = {
  systemeIoBookingCreatedEnabled?: boolean | null;
  systemeIoBookingPaidEnabled?: boolean | null;
} | null;

export function isSystemeIoBookingEventEnabled(
  event: BookingLeadEvent,
  settings: BookingAutomationSettings,
) {
  return event === "booking.created"
    ? settings?.systemeIoBookingCreatedEnabled !== false
    : settings?.systemeIoBookingPaidEnabled !== false;
}

export function getSystemeIoBookingWebhookUrl(value?: string) {
  const endpoint = value?.trim();
  if (!endpoint) return null;

  try {
    const url = new URL(endpoint);
    const localHttp =
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || localHttp ? url : null;
  } catch {
    return null;
  }
}

export async function sendSystemeIoBookingEvent(
  bookingId: string,
  event: BookingLeadEvent,
) {
  const endpoint = process.env.SYSTEME_IO_BOOKING_WEBHOOK_URL;
  if (!endpoint) return;

  const url = getSystemeIoBookingWebhookUrl(endpoint);
  if (!url) {
    console.error("Systeme.io booking webhook URL is invalid or must use HTTPS.");
    return;
  }

  let automationSettings;
  try {
    automationSettings = await prisma.settings.findUnique({
      where: { id: "platform" },
      select: {
        systemeIoBookingCreatedEnabled: true,
        systemeIoBookingPaidEnabled: true,
      },
    });
  } catch (error) {
    console.error("Systeme.io automation settings could not be loaded.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return;
  }
  if (!isSystemeIoBookingEventEnabled(event, automationSettings)) return;

  let booking;
  try {
    booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        rentalDays: true,
        rentAmount: true,
        depositAmount: true,
        deliveryFee: true,
        commissionAmount: true,
        vendorPayoutAmount: true,
        customer: { select: { name: true, email: true } },
        vendor: { select: { shopName: true } },
        product: {
          select: {
            id: true,
            title: true,
            district: true,
            category: { select: { name: true } },
          },
        },
      },
    });
  } catch (error) {
    console.error("Systeme.io booking event could not load booking data.", {
      bookingId,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return;
  }
  if (!booking) {
    console.error("Systeme.io booking event references a missing booking.", {
      bookingId,
    });
    return;
  }

  const eventId = `${event}:${booking.id}`;
  const payload = {
    event,
    eventId,
    occurredAt: new Date().toISOString(),
    data: {
      booking: {
        id: booking.id,
        status: booking.status,
        startDate: booking.startDate.toISOString().slice(0, 10),
        endDate: booking.endDate.toISOString().slice(0, 10),
        rentalDays: booking.rentalDays,
        currency: "INR",
        rentAmount: booking.rentAmount.toFixed(2),
        depositAmount: booking.depositAmount.toFixed(2),
        deliveryFee: booking.deliveryFee.toFixed(2),
        commissionAmount: booking.commissionAmount.toFixed(2),
        vendorPayoutAmount: booking.vendorPayoutAmount.toFixed(2),
      },
      customer: booking.customer,
      vendor: { shopName: booking.vendor.shopName },
      product: {
        id: booking.product.id,
        title: booking.product.title,
        category: booking.product.category.name,
        district: booking.product.district,
      },
    },
  };

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": eventId,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) return;
      console.error("Systeme.io booking webhook rejected an event.", {
        eventId,
        status: response.status,
        attempt,
      });
      if (response.status < 500 || attempt === 2) return;
    } catch (error) {
      console.error("Systeme.io booking webhook request failed.", {
        eventId,
        errorName: error instanceof Error ? error.name : "UnknownError",
        attempt,
      });
      if (attempt === 2) return;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
