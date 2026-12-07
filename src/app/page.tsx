import Link from "next/link";
import Image from "next/image";
import { BusinessCard } from "@/components/business-card";
import { JsonLd } from "@/components/json-ld";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const categories = [
  ["⌂", "Home & interiors", "Interior Design"], ["✿", "Health & wellness", "Wellness"],
  ["✦", "Food & coffee", "Restaurants"], ["◇", "Professional services", "Professional Services"],
  ["▧", "Shops & makers", "Retail"], ["✂", "Personal care", "Beauty"],
  ["⌁", "Repairs & trades", "Home Services"], ["◎", "Events & celebrations", "Events"],
];

export default async function HomePage() {
  const businesses = await prisma.business.findMany({ where: { status: "APPROVED" }, include: { subscription: true, gallery: { orderBy: { sortOrder: "asc" }, take: 1, select: { imageUrl: true, altText: true } }, reviews: { where: { isPublished: true }, select: { rating: true } } }, orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }], take: 30 });
  businesses.sort((a, b) => Number(b.isFeatured || b.subscription?.plan === "PRO") - Number(a.isFeatured || a.subscription?.plan === "PRO") || Number(b.subscription?.plan === "GROWTH") - Number(a.subscription?.plan === "GROWTH"));
  businesses.splice(3);
  const count = await prisma.business.count({ where: { status: "APPROVED" } });
  const siteGraph = { "@context": "https://schema.org", "@type": "Organization", name: process.env.NEXT_PUBLIC_APP_NAME ?? "Neighbourhood", url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000", description: "A public guide to independent local businesses." };
  return <main><JsonLd data={siteGraph} /><section className="hero"><div className="container hero-grid"><div><span className="eyebrow">A directory with a little more heart</span><h1>Find your kind<br />of <span>local.</span></h1><p className="hero-copy">Independent shops, thoughtful studios and reliable local pros. Meet the good people making your neighbourhood better.</p><form className="search-box" action="/directory"><div className="search-field"><label htmlFor="q">I’m looking for</label><input id="q" name="q" placeholder="A designer, a great lunch…" /></div><div className="search-field"><label htmlFor="city">Near</label><input id="city" name="city" placeholder="City or neighbourhood" /></div><button className="btn" type="submit">Find a local</button></form><p className="small-copy">{count.toLocaleString()} independent businesses and counting</p></div><div className="hero-art"><Image className="hero-photo" src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=85" alt="A welcoming independent clothing and lifestyle shop" fill priority sizes="(max-width: 900px) 100vw, 42vw" /></div></div></section>
    <section className="section"><div className="container"><div className="section-head"><div><span className="eyebrow">Explore by interest</span><h2>Good work, close by.</h2></div><p>Start with what you need. Find independent businesses with real character, useful details and a direct line to the people behind them.</p></div><div className="category-grid">{categories.map(([icon, label, category]) => <Link key={label} className="category-tile" href={"/directory?category=" + encodeURIComponent(category)}><span className="category-icon" aria-hidden="true">{icon}</span><strong>{label}</strong><small>Explore local businesses</small></Link>)}</div></div></section>
    <section className="section compact"><div className="container"><div className="section-head"><div><span className="eyebrow">Picked for your neighbourhood</span><h2>Worth knowing about.</h2></div><Link className="text-link" href="/directory">Browse the directory →</Link></div>{businesses.length ? <div className="business-grid">{businesses.map((business) => <BusinessCard key={business.id} business={business} />)}</div> : <div className="empty"><h2>Fresh starts live here.</h2><p>Be one of the first local businesses people discover.</p><Link className="btn" href="/dashboard/new">Create your listing</Link></div>}</div></section>
    <section className="section"><div className="container"><div className="cta-band"><div><span className="eyebrow" style={{ color: "#b8dfcb" }}>Made for the people behind the work</span><h2>Your business deserves a good first impression.</h2><p>Publish a polished profile and portfolio in minutes. Start free, grow when you’re ready.</p></div><Link className="btn" href="/dashboard/new">Build your free page →</Link></div></div></section></main>;
}
