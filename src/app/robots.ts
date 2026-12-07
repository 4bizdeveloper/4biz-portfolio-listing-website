import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://4biz.com";
  return { rules: [{ userAgent: "*", allow: ["/", "/directory/", "/business/"], disallow: ["/admin", "/dashboard", "/api/", "/login", "/signup", "/verify"] }], sitemap: base + "/sitemap.xml", host: base };
}
