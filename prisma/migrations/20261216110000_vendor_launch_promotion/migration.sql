ALTER TABLE "Settings"
ADD COLUMN "vendorLaunchPromoStartsAt" TIMESTAMP(3);

ALTER TABLE "Subscription"
ADD COLUMN "launchPromoStartsAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Subscription_vendorId_launchPromoStartsAt_key"
ON "Subscription"("vendorId", "launchPromoStartsAt");
