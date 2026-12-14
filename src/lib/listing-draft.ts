import { z } from "zod";

export const listingStepSchemas = {
  2: z.object({
    title: z.string().trim().min(5).max(120),
    brand: z.string().trim().max(80).default(""),
    model: z.string().trim().max(80).default(""),
    modelYear: z.number().int().min(1950).nullable().default(null),
  }),
  3: z.object({
    condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]),
    specs: z.string().trim().max(2500).default(""),
    categorySpecs: z.record(z.string(), z.string().max(180)).default({}),
    accessories: z.string().trim().max(1500).default(""),
  }),
  4: z.object({
    dailyRent: z.number().min(1).max(1_000_000),
    securityDeposit: z.number().min(0).max(10_000_000),
    minRentalDays: z.number().int().min(1).max(90),
    stock: z.number().int().min(1).max(500),
  }),
  5: z.object({
    area: z.string().trim().min(2).max(100),
    deliveryAvailable: z.boolean(),
    deliveryFee: z.number().min(0).max(1_000_000),
  }),
};

export const completeListingSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().trim().min(5).max(120),
  brand: z.string().trim().max(80).default(""),
  model: z.string().trim().max(80).default(""),
  modelYear: z.number().int().min(1950).nullable().default(null),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]),
  specs: z.string().trim().max(2500).default(""),
  categorySpecs: z.record(z.string(), z.string().max(180)).default({}),
  accessories: z.string().trim().max(1500).default(""),
  dailyRent: z.number().min(1).max(1_000_000),
  securityDeposit: z.number().min(0).max(10_000_000),
  minRentalDays: z.number().int().min(1).max(90),
  stock: z.number().int().min(1).max(500),
  area: z.string().trim().min(2).max(100),
  deliveryAvailable: z.boolean(),
  deliveryFee: z.number().min(0).max(1_000_000),
  photos: z.array(z.string().min(1)).min(1).max(5),
});

export function listingDraftRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export function photosFromDraft(value: unknown) {
  const photos = listingDraftRecord(value).photos;
  return Array.isArray(photos)
    ? photos.filter((photo): photo is string => typeof photo === "string")
    : [];
}

export function specsFromText(value: string) {
  const rows = value
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  const specs: Record<string, string> = {};
  for (const [index, row] of rows.entries()) {
    const separator = row.indexOf(":");
    const key = separator > 0 ? row.slice(0, separator).trim() : `Detail ${index + 1}`;
    const specValue = separator > 0 ? row.slice(separator + 1).trim() : row;
    specs[key.slice(0, 60)] = specValue.slice(0, 250);
  }
  return specs;
}

export function splitAccessories(value: string) {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 30);
}
