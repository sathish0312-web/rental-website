import { PrismaClient } from "@prisma/client";
import { getDatabaseUrlForPrisma } from "../src/lib/database-url";
import { DEFAULT_SUBSCRIPTION_PLANS } from "../src/lib/subscription-plans";
import { defaultCategories } from "./default-categories";

const databaseUrl = getDatabaseUrlForPrisma();
const prisma = new PrismaClient({
  ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
});

async function main() {
  for (const [sortOrder, category] of defaultCategories.entries()) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        ...category,
        sortOrder,
        isVisible: true,
      },
    });
  }

  await prisma.settings.upsert({
    where: { id: "platform" },
    update: {},
    create: {
      id: "platform",
      commissionPercent: 10,
      monthlySubscriptionFee: 100,
      homepageBanners: [],
    },
  });

  const plans = [];
  for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
    plans.push(await prisma.subscriptionPlan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: plan,
    }));
  }
  const basicPlan = plans.find(({ slug }) => slug === "basic-verified");
  if (!basicPlan) {
    throw new Error("The Basic Verified subscription plan is missing.");
  }
  await prisma.vendorSubscription.updateMany({
    where: { planId: null },
    data: { planId: basicPlan.id, billingCycle: "MONTHLY" },
  });

  console.log(
    `Ensured ${defaultCategories.length} default categories, platform settings, and subscription plans.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Default category setup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
