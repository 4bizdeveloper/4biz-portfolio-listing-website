import Link from "next/link";
import Image from "next/image";

type CardBusiness = { slug: string; name: string; category: string; city: string; locality: string | null; tagline: string | null; description: string; isVerified: boolean; isFeatured: boolean; gallery?: { imageUrl: string; altText: string }[]; subscription?: { plan: string; status: string } | null; reviews?: { rating: number }[] };

export function BusinessCard({ business }: { business: CardBusiness }) {
  const rating = business.reviews?.length ? business.reviews.reduce((n, r) => n + r.rating, 0) / business.reviews.length : null;
  const paid = business.subscription?.status === "ACTIVE" && (business.subscription.plan === "GROWTH" || business.subscription.plan === "PRO");
  const featured = business.isFeatured || business.subscription?.plan === "PRO";
  const thumbnail = business.gallery?.[0];
  return <Link className="business-card" href={"/business/" + encodeURIComponent(business.slug)} aria-label={`View ${business.name} listing`}>{thumbnail ? <div className="business-card-image">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={thumbnail.imageUrl} alt={thumbnail.altText} loading="lazy" decoding="async" referrerPolicy="no-referrer" /></div> : null}<div className="business-card-top"><div className="business-avatar" aria-hidden="true">{business.name.slice(0, 1).toUpperCase()}</div><div><h3>{business.name}</h3><div className="meta">{business.category} · {business.city}</div></div></div><div>{featured && <span className="badge featured">Featured</span>} {paid && business.isVerified && <span className="badge">✓ Verified</span>}</div><p>{business.tagline || business.description.slice(0, 112) + (business.description.length > 112 ? "…" : "")}</p><div className="business-card-bottom"><span>{business.locality ? business.locality + " · " : ""}{business.city}</span><span className="rating">{rating ? "★ " + rating.toFixed(1) : "New listing"}</span></div></Link>;
}
