import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://4biz.com";
  const businesses = await prisma.business.findMany({ where: { status: "APPROVED" }, select: { slug: true, updatedAt: true } });
  const facets = await prisma.business.findMany({ where: { status: "APPROVED" }, select: { city: true, category: true }, distinct: ["city", "category"] });
  const cities = Array.from(new Set(facets.map((row) => row.city)));
  const categories = new Map<string, Set<string>>();
  for (const item of facets) { const key = item.city.toLowerCase().replace(/\s+/g, "-"); if (!categories.has(key)) categories.set(key, new Set()); categories.get(key)?.add(item.category); }
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: base + "/directory", changeFrequency: "hourly", priority: .9 },
    { url: base + "/pricing", changeFrequency: "monthly", priority: .6 },
    ...cities.map((city) => ({ url: base + "/directory/" + city.toLowerCase().replace(/\s+/g, "-"), changeFrequency: "daily" as const, priority: .8 })),
    ...Array.from(categories.entries()).flatMap(([city, values]) => Array.from(values).map((category) => ({ url: base + "/directory/" + city + "/" + category.toLowerCase().replace(/[^a-z0-9]+/g, "-"), changeFrequency: "daily" as const, priority: .7 }))),
    ...businesses.map((business) => ({ url: base + "/business/" + business.slug, lastModified: business.updatedAt, changeFrequency: "weekly" as const, priority: .7 })),
  ];
}
