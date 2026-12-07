import { requireUser } from "@/lib/auth";
import { updateLeadAction } from "@/lib/actions";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function LeadInbox() {
  const user = await requireUser();
  const paidBusiness = await prisma.subscription.findFirst({ where: { status: "ACTIVE", plan: { in: ["GROWTH", "PRO"] }, business: { ownerId: user.id } }, select: { id: true } });
  if (!paidBusiness) redirect("/pricing?error=The+lead+inbox+is+included+with+Growth+and+Pro");
  const leads = await prisma.lead.findMany({ where: { business: { ownerId: user.id } }, include: { business: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return <main className="container"><section className="page-intro"><span className="eyebrow">Customer enquiries</span><h1>Your lead inbox.</h1><p>A direct line between your business and the people looking for your help.</p></section>{leads.length ? <div className="table-wrap"><table><thead><tr><th>Enquiry</th><th>Business</th><th>Contact</th><th>Received</th><th>Status</th></tr></thead><tbody>{leads.map((lead) => <tr key={lead.id}><td><strong>{lead.name}</strong><br />{lead.message}</td><td>{lead.business.name}</td><td><a href={"tel:" + lead.phone}>{lead.phone}</a>{lead.email && <><br /><a href={"mailto:" + lead.email}>{lead.email}</a></>}</td><td>{lead.createdAt.toLocaleDateString()}</td><td><form action={updateLeadAction} className="inline-form"><input type="hidden" name="leadId" value={lead.id} /><select name="status" defaultValue={lead.status}><option value="NEW">New</option><option value="CONTACTED">Contacted</option></select><button className="btn" type="submit">Save</button></form></td></tr>)}</tbody></table></div> : <div className="empty"><h2>Your next good conversation is out there.</h2><p>Customer enquiries sent through your public page will appear here.</p></div>}</main>;
}
