import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { BusinessCard } from "@/components/business-card";
import { prisma } from "@/lib/prisma";
import { titleCase } from "@/lib/utils";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ city: string; category: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const p = await params, city = titleCase(p.city), category = titleCase(p.category); return { title: category + " in " + city, description: "Compare trusted " + category.toLowerCase() + " in " + city + ". Read reviews and contact a local business." }; }
export default async function CityCategoryPage({ params }: Props) {
  const p = await params, city = titleCase(p.city), category = titleCase(p.category.replace(/-/g, " "));
  const rows = await prisma.business.findMany({ where: { status: "APPROVED", city: { contains: city }, category: { contains: category } }, include: { subscription: true, reviews: { where: { isPublished: true }, select: { rating: true } } }, orderBy: [{ isFeatured: "desc" }, { isVerified: "desc" }], take: 60 });
  rows.sort((a, b) => Number(b.isFeatured || b.subscription?.plan === "PRO") - Number(a.isFeatured || a.subscription?.plan === "PRO") || Number(b.subscription?.status === "ACTIVE" && b.subscription.plan === "GROWTH") - Number(a.subscription?.status === "ACTIVE" && a.subscription.plan === "GROWTH"));
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", itemListElement: rows.map((business, index) => ({ "@type": "ListItem", position: index + 1, name: business.name, url: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000") + "/business/" + business.slug })) };
  return <main className="container"><JsonLd data={itemList} /><section className="page-intro"><span className="eyebrow"><Link href={"/directory/" + p.city}>{city}</Link> · Local guide</span><h1>{category} in {city}.</h1><p>Independent local businesses, selected for the work they do and the care they bring to it.</p></section>{rows.length ? <div className="business-grid">{rows.map((business) => <BusinessCard key={business.id} business={business} />)}</div> : <div className="empty"><h2>Nothing listed here yet.</h2><p>If you know a good {category.toLowerCase()}, invite them to get listed.</p><Link className="btn" href="/dashboard/new">Add a business</Link></div>}</main>;
}
