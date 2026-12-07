import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { isOpenNow } from "@/lib/business-hours";
import { BusinessCard } from "@/components/business-card";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Local business directory", description: "Search independent businesses by name, service and city." };
type Params = Promise<{ q?: string; city?: string; category?: string; verified?: string; open?: string; minRating?: string }>;

export default async function DirectoryPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "", city = params.city?.trim() ?? "", category = params.category?.trim() ?? "";
  const directoryTerms = await prisma.directoryTerm.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] });
  const candidates = await prisma.business.findMany({
    where: { status: "APPROVED", ...(params.verified === "1" ? { isVerified: true } : {}), ...(city ? { city: { contains: city } } : {}), ...(category ? { category: { contains: category } } : {}), ...(q ? { OR: [{ name: { contains: q } }, { category: { contains: q } }, { description: { contains: q } }, { tagline: { contains: q } }] } : {}) },
    include: { subscription: true, reviews: { where: { isPublished: true }, select: { rating: true } } }, orderBy: [{ isFeatured: "desc" }, { isVerified: "desc" }, { createdAt: "desc" }], take: 200,
  });
  const minimumRating = Math.max(0, Math.min(5, Number(params.minRating) || 0));
  const businesses = candidates.filter((business) => {
    const average = business.reviews.length ? business.reviews.reduce((sum, review) => sum + review.rating, 0) / business.reviews.length : 0;
    return average >= minimumRating && (params.open !== "1" || isOpenNow(business.businessHours, business.timeZone));
  });
  businesses.sort((a, b) => Number(b.isFeatured || b.subscription?.plan === "PRO") - Number(a.isFeatured || a.subscription?.plan === "PRO") || Number(b.subscription?.status === "ACTIVE" && b.subscription.plan === "GROWTH") - Number(a.subscription?.status === "ACTIVE" && a.subscription.plan === "GROWTH") || Number(b.isVerified) - Number(a.isVerified));
  const categoryOptions = Array.from(new Set([...businesses.map((b) => b.category), ...directoryTerms.filter((term) => term.kind === "CATEGORY").map((term) => term.name)])).sort();
  const cityOptions = Array.from(new Set([...businesses.map((b) => b.city), ...directoryTerms.filter((term) => term.kind === "CITY").map((term) => term.name)])).sort();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", itemListElement: businesses.map((business, index) => ({ "@type": "ListItem", position: index + 1, name: business.name, url: appUrl + "/business/" + business.slug })) };
  return <main className="container"><JsonLd data={itemList} /><section className="page-intro"><span className="eyebrow">The local directory</span><h1>Find a good one.</h1><p>Independent businesses worth getting to know.</p></section><form className="filter-panel filter-form" action="/directory"><div className="field"><label htmlFor="q">Keyword</label><input id="q" name="q" defaultValue={q} placeholder="Try ‘interior design’" /></div><div className="field"><label htmlFor="city">City</label><input id="city" name="city" list="cities" defaultValue={city} placeholder="Any city" /><datalist id="cities">{cityOptions.map((c) => <option key={c} value={c} />)}</datalist></div><div className="field"><label htmlFor="category">Category</label><input id="category" name="category" list="categories" defaultValue={category} placeholder="Any category" /><datalist id="categories">{categoryOptions.map((c) => <option key={c} value={c} />)}</datalist></div><div className="field"><label htmlFor="minRating">Minimum rating</label><select id="minRating" name="minRating" defaultValue={params.minRating ?? "0"}><option value="0">Any rating</option><option value="3">3 stars</option><option value="4">4 stars</option><option value="5">5 stars</option></select></div><div className="field"><label><input type="checkbox" name="verified" value="1" defaultChecked={params.verified === "1"} /> Verified only</label><label><input type="checkbox" name="open" value="1" defaultChecked={params.open === "1"} /> Open now</label></div><button className="btn" type="submit">Search</button></form><section className="section compact"><div className="section-head"><p>{businesses.length} {businesses.length === 1 ? "business" : "businesses"} {city ? "in " + city : "to explore"}</p></div>{businesses.length ? <div className="business-grid">{businesses.map((business) => <BusinessCard key={business.id} business={business} />)}</div> : <div className="empty"><h2>No listings found just yet.</h2><p>Try another search, or help your favourite local business get discovered.</p><a className="btn" href="/dashboard/new">Add a business</a></div>}</section></main>;
}
