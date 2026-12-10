import { PrismaClient } from "@prisma/client";
import { getDatabaseUrlForPrisma } from "../src/lib/database-url";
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

  console.log(
    `Ensured ${defaultCategories.length} default categories and platform settings.`,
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
