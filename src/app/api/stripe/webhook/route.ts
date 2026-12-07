import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET, key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key) return NextResponse.json({ error: "Billing webhook is not configured." }, { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });
  let event: Stripe.Event;
  try { event = new Stripe(key).webhooks.constructEvent(await request.text(), signature, secret); }
  catch { return NextResponse.json({ error: "Invalid signature." }, { status: 400 }); }
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session, businessId = session.metadata?.businessId, plan = session.metadata?.plan, interval = session.metadata?.interval;
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
    if (businessId && (plan === "GROWTH" || plan === "PRO") && subscriptionId) {
      await prisma.subscription.update({ where: { businessId }, data: { plan, interval: interval === "YEARLY" ? "YEARLY" : "MONTHLY", status: "ACTIVE", stripeCustomerId: typeof session.customer === "string" ? session.customer : null, stripeSubscriptionId: subscriptionId } });
      await prisma.business.update({ where: { id: businessId }, data: { platformBranding: false, isFeatured: plan === "PRO" } });
    }
  }
  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object as Stripe.Subscription;
    const record = await prisma.subscription.findFirst({ where: { stripeSubscriptionId: subscription.id } });
    await prisma.subscription.updateMany({ where: { stripeSubscriptionId: subscription.id }, data: { status: "CANCELED", plan: "FREE", stripeSubscriptionId: null } });
    if (record) await prisma.business.update({ where: { id: record.businessId }, data: { platformBranding: true, isFeatured: false } });
  }
  if (event.type === "customer.subscription.updated") {
    const subscription = event.data.object as Stripe.Subscription;
    const record = await prisma.subscription.findUnique({ where: { stripeSubscriptionId: subscription.id }, select: { businessId: true } });
    const plan = subscription.metadata.plan === "GROWTH" || subscription.metadata.plan === "PRO" ? subscription.metadata.plan : undefined;
    const interval = subscription.metadata.interval === "YEARLY" ? "YEARLY" : "MONTHLY";
    await prisma.subscription.updateMany({ where: { stripeSubscriptionId: subscription.id }, data: { ...(plan ? { plan } : {}), interval, status: subscription.status === "active" ? "ACTIVE" : "PAST_DUE", currentPeriodEnd: new Date(subscription.items.data[0]?.current_period_end ? subscription.items.data[0].current_period_end * 1000 : Date.now()) } });
    if (record && plan) await prisma.business.update({ where: { id: record.businessId }, data: { platformBranding: false, isFeatured: plan === "PRO" } });
  }
  return NextResponse.json({ received: true });
}
