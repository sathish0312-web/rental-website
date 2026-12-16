import assert from "node:assert/strict";
import test from "node:test";
import {
  getSystemeIoBookingWebhookUrl,
  isSystemeIoBookingEventEnabled,
} from "../src/lib/integrations/systeme-io";

test("Systeme.io booking events stay enabled unless explicitly disabled", () => {
  assert.equal(isSystemeIoBookingEventEnabled("booking.created", null), true);
  assert.equal(
    isSystemeIoBookingEventEnabled("booking.created", {
      systemeIoBookingCreatedEnabled: false,
    }),
    false,
  );
  assert.equal(
    isSystemeIoBookingEventEnabled("booking.paid", {
      systemeIoBookingCreatedEnabled: false,
      systemeIoBookingPaidEnabled: true,
    }),
    true,
  );
});

test("Systeme.io webhook settings accept HTTPS and local development endpoints only", () => {
  assert.equal(
    getSystemeIoBookingWebhookUrl("https://hooks.example.com/rentbee")?.hostname,
    "hooks.example.com",
  );
  assert.equal(
    getSystemeIoBookingWebhookUrl("http://localhost:3001/hook")?.port,
    "3001",
  );
  assert.equal(
    getSystemeIoBookingWebhookUrl("http://hooks.example.com/hook"),
    null,
  );
  assert.equal(getSystemeIoBookingWebhookUrl("not a url"), null);
});
