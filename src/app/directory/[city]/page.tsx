import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { BusinessCard } from "@/components/business-card";
import { prisma } from "@/lib/prisma";
import { titleCase } from "@/lib/utils";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ city: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { city } = await params; return { title: "Local businesses in " + titleCase(city), description: "Explore independent businesses, studios and services in " + titleCase(city) + "." }; }
export default async function CityPage({ params }: Props) {
  const { city: slug } = await params, city = titleCase(slug);
  const rows = await prisma.business.findMany({ where: { status: "APPROVED", city: { contains: city } }, include: { subscription: true, reviews: { where: { isPublished: true }, select: { rating: true } } }, orderBy: [{ isFeatured: "desc" }, { isVerified: "desc" }], take: 60 });
  rows.sort((a, b) => Number(b.isFeatured || b.subscription?.plan === "PRO") - Number(a.isFeatured || a.subscription?.plan === "PRO") || Number(b.subscription?.status === "ACTIVE" && b.subscription.plan === "GROWTH") - Number(a.subscription?.status === "ACTIVE" && a.subscription.plan === "GROWTH"));
  const categories = Array.from(new Set(rows.map((row) => row.category)));
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", itemListElement: rows.map((business, index) => ({ "@type": "ListItem", position: index + 1, name: business.name, url: (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000") + "/business/" + business.slug })) };
  return <main className="container"><JsonLd data={itemList} /><section className="page-intro"><span className="eyebrow">Local businesses</span><h1>Made in {city}.</h1><p>Meet the independent shops and skilled people doing good work around {city}.</p></section><div className="subnav"><Link href="/directory">All businesses</Link>{categories.map((category) => <Link key={category} href={"/directory/" + slug + "/" + category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}>{category}</Link>)}</div>{rows.length ? <div className="business-grid">{rows.map((business) => <BusinessCard key={business.id} business={business} />)}</div> : <div className="empty"><h2>We’re just getting to know this city.</h2><p>Start the local list with your business.</p><Link className="btn" href="/dashboard/new">Create a listing</Link></div>}</main>;
}
