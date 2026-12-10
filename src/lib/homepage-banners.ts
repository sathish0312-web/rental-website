import { z } from "zod";

export const homepageBannerSchema = z.object({
  title: z.string().trim().min(1).max(120),
  titleTa: z.string().trim().max(120).optional(),
  active: z.boolean(),
});

export const homepageBannersSchema = z.array(homepageBannerSchema).max(5);

export type HomepageBanner = z.infer<typeof homepageBannerSchema>;

export function parseHomepageBanners(value: unknown): HomepageBanner[] {
  const parsed = homepageBannersSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("Homepage banner settings have an invalid format.");
  }
  return parsed.data;
}
