import Link from "next/link";
import { approveBusinessAction, changePlanAction, createDirectoryTermAction, deleteDirectoryTermAction, moderateReviewAction, suspendBusinessAction, updatePlanPriceAction } from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string; prices?: string; terms?: string; plan?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const [businessCount, pendingCount, subscriptions, pendingBusinesses, businesses, pendingReviews, logs, prices, terms] = await Promise.all([
    prisma.business.count(),
    prisma.business.count({ where: { status: "PENDING" } }),
    prisma.subscription.findMany({ where: { status: "ACTIVE", plan: { in: ["GROWTH", "PRO"] } }, select: { plan: true, interval: true } }),
    prisma.business.findMany({ where: { status: "PENDING" }, include: { owner: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" }, take: 50 }),
    prisma.business.findMany({ include: { owner: { select: { name: true } }, subscription: true }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.review.findMany({ where: { isPublished: false }, include: { business: { select: { name: true } }, author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.auditLog.findMany({ where: { event: { startsWith: "OTP_" } }, include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.planPrice.findMany({ orderBy: { plan: "asc" } }),
    prisma.directoryTerm.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] }),
  ]);
  const priceMap = new Map(prices.map((price) => [price.plan, { monthly: price.monthlyPrice, yearly: price.yearlyPrice }]));
  const mrr = subscriptions.reduce((sum, sub) => { const price = priceMap.get(sub.plan); return sum + (price ? (sub.interval === "YEARLY" ? price.yearly / 12 : price.monthly) : 0); }, 0);
  return <main className="container">
    <section className="page-intro"><span className="eyebrow">Platform control center</span><h1>Neighbourhood at a glance.</h1><p>Review new listings, keep quality high and see what is happening across the directory.</p></section>
    {query.error && <div className="alert" role="alert">{query.error}</div>}{(query.prices || query.terms || query.plan) && <div className="alert success" role="status">Your platform settings have been saved.</div>}
    <div className="kpi-grid"><div className="kpi"><span>Total businesses</span><strong>{businessCount}</strong></div><div className="kpi"><span>Active paid plans</span><strong>{subscriptions.length}</strong></div><div className="kpi"><span>Estimated MRR</span><strong>${mrr.toFixed(0)}</strong></div><div className="kpi"><span>Pending approvals</span><strong>{pendingCount}</strong></div></div>
    <section className="panel admin-shortcut"><div><span className="eyebrow">Account tools</span><h2>Customer accounts</h2><p>View and update customer contact details, usernames, and passwords.</p></div><Link className="btn" href="/admin/customers">Manage customers</Link></section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Quality and trust</span><h2>Needs a review.</h2></div></div>
      {pendingBusinesses.length ? <div className="table-wrap"><table><thead><tr><th>Business</th><th>Owner</th><th>Created</th><th>Moderation</th></tr></thead><tbody>{pendingBusinesses.map((b) => <tr key={b.id}><td><strong>{b.name}</strong><br />{b.category} · {b.city}</td><td>{b.owner.name}<br />{b.owner.email}</td><td>{b.createdAt.toLocaleDateString()}</td><td><form action={approveBusinessAction} className="inline-form"><input type="hidden" name="businessId" value={b.id} /><label className="small-copy"><input type="checkbox" name="verified" /> Verified</label><label className="small-copy"><input type="checkbox" name="featured" /> Featured</label><button className="btn" type="submit">Approve</button></form></td></tr>)}</tbody></table></div> : <div className="empty"><h2>All clear for now.</h2><p>New business submissions will wait here for review.</p></div>}
    </section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Moderation queue</span><h2>Customer reviews.</h2></div></div>
      {pendingReviews.length ? <div className="table-wrap"><table><thead><tr><th>Review</th><th>Listing</th><th>Rating</th><th>Action</th></tr></thead><tbody>{pendingReviews.map((review) => <tr key={review.id}><td>{review.author.name}<br />{review.body}</td><td>{review.business.name}</td><td>{"★".repeat(review.rating)}</td><td><form action={moderateReviewAction} className="inline-form"><input type="hidden" name="reviewId" value={review.id} /><label><input type="checkbox" name="publish" /> Publish</label><button className="btn" type="submit">Save</button></form></td></tr>)}</tbody></table></div> : <p className="muted">No customer reviews are waiting for moderation.</p>}
    </section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Platform listings</span><h2>Every business.</h2></div><Link className="text-link" href="/directory">View public directory →</Link></div>
      <div className="table-wrap"><table><thead><tr><th>Business</th><th>Owner</th><th>Status</th><th>Plan</th><th>Manage</th></tr></thead><tbody>{businesses.map((b) => <tr key={b.id}><td><Link className="text-link" href={"/business/" + b.slug}>{b.name}</Link><br />{b.city} · {b.category}</td><td>{b.owner.name}</td><td>{b.status}{b.isVerified ? " · verified" : ""}{b.isFeatured ? " · featured" : ""}</td><td><form action={changePlanAction} className="inline-form"><input type="hidden" name="businessId" value={b.id} /><select name="plan" defaultValue={b.subscription?.plan ?? "FREE"}><option value="FREE">Free</option><option value="GROWTH">Growth</option><option value="PRO">Pro</option></select><button className="btn secondary small" type="submit">Set plan</button></form></td><td><div className="inline-form"><Link className="btn secondary small" href={"/dashboard/business/" + b.id}>Edit profile</Link>{b.status !== "SUSPENDED" && <form action={suspendBusinessAction}><input type="hidden" name="businessId" value={b.id} /><button className="btn small" type="submit">Suspend</button></form>}</div></td></tr>)}</tbody></table></div>
      <p className="small-copy">Edit listing categories, city names and SEO details from each business profile. Plan prices are configured in <code>src/lib/plans.ts</code>.</p>
    </section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Plan and pricing controls</span><h2>Subscription prices.</h2></div></div>
      <div className="business-grid">{(["FREE", "GROWTH", "PRO"] as const).map((key) => { const defaults = key === "FREE" ? { monthly: 0, yearly: 0 } : key === "GROWTH" ? { monthly: 19, yearly: 190 } : { monthly: 49, yearly: 490 }; const price = priceMap.get(key) ?? defaults; return <form className="panel" action={updatePlanPriceAction} key={key}><h3>{key === "PRO" ? "Pro / Featured" : key === "GROWTH" ? "Growth" : "Free"}</h3><input type="hidden" name="plan" value={key} /><div className="field"><label htmlFor={key + "-monthly"}>Monthly USD</label><input id={key + "-monthly"} name="monthlyPrice" type="number" min="0" max="100000" step="1" required defaultValue={price.monthly} /></div><div className="field"><label htmlFor={key + "-yearly"}>Yearly USD</label><input id={key + "-yearly"} name="yearlyPrice" type="number" min="0" max="1000000" step="1" required defaultValue={price.yearly} /></div><button className="btn secondary" type="submit">Save prices</button></form>; })}</div>
    </section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Search taxonomy</span><h2>Cities and categories.</h2></div></div>
      <form action={createDirectoryTermAction} className="filter-panel filter-form"><div className="field"><label htmlFor="kind">Term type</label><select id="kind" name="kind"><option value="CATEGORY">Category</option><option value="CITY">City</option></select></div><div className="field"><label htmlFor="termName">Name</label><input id="termName" name="name" maxLength={80} required /></div><button className="btn" type="submit">Add term</button></form>
      {terms.length > 0 && <div className="subnav">{terms.map((term) => <form action={deleteDirectoryTermAction} key={term.id} className="inline-form"><input type="hidden" name="termId" value={term.id} /><span className="badge">{term.kind === "CITY" ? "City" : "Category"}: {term.name}</span><button className="btn secondary small" type="submit" aria-label={"Remove " + term.name}>Remove</button></form>)}</div>}
    </section>
    <section className="section compact"><div className="section-head"><div><span className="eyebrow">Security events</span><h2>Recent verification activity.</h2></div></div>
      {logs.length ? <div className="table-wrap"><table><thead><tr><th>Account</th><th>Event</th><th>Time</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id}><td>{log.user?.email ?? "Deleted account"}</td><td>{log.event}</td><td>{log.createdAt.toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="muted">No recent sign-in codes.</p>}
    </section>
  </main>;
}
