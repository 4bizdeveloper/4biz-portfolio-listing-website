import type { Metadata } from "next";
import Link from "next/link";
import { checkoutAction } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { plans } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Simple plans for local businesses", description: "Start with a free directory listing. Add the tools and reach your business needs." };

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser(), query = await searchParams;
  const [businesses, priceRows] = await Promise.all([
    user ? prisma.business.findMany({ where: { ownerId: user.id }, select: { id: true, name: true } }) : Promise.resolve([]),
    prisma.planPrice.findMany(),
  ]);
  const priceMap = new Map(priceRows.map((price) => [price.plan, { monthly: price.monthlyPrice, yearly: price.yearlyPrice }]));
  return <main className="container"><section className="page-intro"><span className="eyebrow">Clear, simple pricing</span><h1>Room to grow, at your pace.</h1><p>Get discovered for free. Add the tools that help turn more of those visits into customers.</p></section>{query.error && <div className="alert" role="alert">{query.error}</div>}
    <div className="business-grid">{Object.entries(plans).map(([key, plan]) => { const prices = priceMap.get(key) ?? { monthly: plan.monthly, yearly: plan.yearly }; return <article key={key} className="panel"><span className="eyebrow">{key === "PRO" ? "For established teams" : key === "GROWTH" ? "For growing businesses" : "A good place to start"}</span><h2 style={{ fontSize: "2rem", marginTop: 10 }}>{plan.name}</h2><p><strong style={{ color: "var(--ink)", fontSize: "2rem" }}>{prices.monthly === 0 ? "$0" : "$" + prices.monthly}</strong><span className="muted"> / month</span></p><p className="small-copy">Or {prices.yearly === 0 ? "$0" : "$" + prices.yearly} billed yearly</p><ul style={{ paddingLeft: 20, minHeight: 240 }}>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
      {businesses.length ? businesses.map((business) => <form action={checkoutAction} key={business.id} style={{ marginBottom: 10 }}><input type="hidden" name="businessId" value={business.id} /><input type="hidden" name="plan" value={key} />{prices.monthly === 0 ? <button className="btn secondary" name="interval" value="MONTHLY" type="submit" style={{ width: "100%" }}>Choose Free for {business.name}</button> : <div style={{ display: "grid", gap: 8 }}><button className={key === "GROWTH" ? "btn" : "btn secondary"} name="interval" value="MONTHLY" type="submit" style={{ width: "100%" }}>Monthly · ${prices.monthly}/mo · {business.name}</button><button className="btn secondary" name="interval" value="YEARLY" type="submit" style={{ width: "100%" }}>Yearly · ${prices.yearly}/yr</button></div>}</form>) : <Link className="btn" style={{ width: "100%" }} href={user ? "/dashboard/new" : "/signup"}>{user ? "Create a business page" : "Get started"}</Link>}
    </article>; })}</div>
    <section className="section compact"><div className="panel"><h2 style={{ fontSize: "1.55rem" }}>Billing details</h2><p>Paid plans renew through Stripe. Your plan changes after Stripe confirms a payment. Local development includes a preview-only plan switch while keys are empty.</p><p className="small-copy">Prices are in USD. Yearly plans are billed once per year.</p></div></section>
  </main>;
}
