"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Stripe from "stripe";
import { clearSession, currentUser, requestIp, requireAdmin, requireUser, setSession } from "@/lib/auth";
import { consumeOtp, issueOtp } from "@/lib/otp";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { plans, type PlanKey } from "@/lib/plans";

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const weekdayKeys = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const readFaqs = (form: FormData, limit: number) => {
  const hasStructuredFaqs = form.has("faqQuestion_0") || form.has("faqAnswer_0");
  if (hasStructuredFaqs) return Array.from({ length: limit }, (_, index) => [field(form, `faqQuestion_${index}`), field(form, `faqAnswer_${index}`)] as const).filter(([question, answer]) => question && answer && question.length <= 180 && answer.length <= 800);
  return field(form, "faqs").split("\n").map((line) => line.split("|", 2).map((part) => part.trim())).filter((parts) => parts.length === 2 && parts[0] && parts[1] && parts[0].length <= 180 && parts[1].length <= 800).slice(0, limit);
};
const readBusinessHours = (form: FormData) => {
  const schedule: Record<string, string[][]> = {};
  for (const day of weekdayKeys) {
    if (form.get(`open_${day}`) !== "on") continue;
    const start = field(form, `start_${day}`), end = field(form, `end_${day}`);
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(start) && /^([01]\d|2[0-3]):[0-5]\d$/.test(end) && start < end) schedule[day] = [[start, end]];
  }
  return Object.keys(schedule).length ? JSON.stringify(schedule) : field(form, "businessHours") || null;
};
const loginError = (text: string) => "/login?error=" + encodeURIComponent(text);
const externalUrl = (value: string) => {
  if (!value) return null;
  try { const parsed = new URL(value); return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null; }
  catch { return null; }
};
async function galleryImages(form: FormData, limit: number) {
  const links = form.getAll("gallery").map((value) => externalUrl(String(value).trim())).filter((value): value is string => Boolean(value));
  const files = form.getAll("galleryFiles").filter((value): value is File => value instanceof File && value.size > 0);
  const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const accepted = files.filter((file) => Boolean(allowedTypes[file.type]) && file.size <= 2 * 1024 * 1024).slice(0, Math.max(0, limit - links.length));
  if (!accepted.length) return links.slice(0, limit);
  const uploadDirectory = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDirectory, { recursive: true });
  const uploaded = await Promise.all(accepted.map(async (file) => {
    const filename = randomBytes(18).toString("hex") + "." + allowedTypes[file.type];
    await writeFile(path.join(uploadDirectory, filename), Buffer.from(await file.arrayBuffer()), { flag: "wx" });
    return "/uploads/" + filename;
  }));
  return [...links, ...uploaded].slice(0, limit);
}

export async function registerAction(form: FormData) {
  const name = field(form, "name"), email = field(form, "email").toLowerCase(), phone = field(form, "phone"), username = field(form, "username").toLowerCase() || null, password = field(form, "password");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10) redirect(loginError("Enter your name, a valid email and a password with at least 10 characters."));
  if (username && !/^[a-z0-9._-]{3,30}$/.test(username)) redirect(loginError("Choose a username with 3–30 letters, numbers, dots, underscores or hyphens."));
  if (await prisma.user.findFirst({ where: { OR: [{ email }, ...(phone ? [{ phone }] : []), ...(username ? [{ username }] : [])] } })) redirect(loginError("That email, phone or username already has an account."));
  const user = await prisma.user.create({ data: { name, username, email, phone: phone || null, passwordHash: await bcrypt.hash(password, 12), otpChannel: "EMAIL" }, select: { id: true, email: true, phone: true, otpChannel: true } });
  if (process.env.NODE_ENV !== "production") {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    await setSession({ id: user.id, role: "USER" });
    redirect("/dashboard");
  }
  let delivery: { devFallback: boolean };
  try { delivery = await issueOtp(user); }
  catch (error) { redirect(loginError(error instanceof Error ? error.message : "Unable to send a verification code.")); }
  redirect("/verify?user=" + user.id + (delivery.devFallback ? "&dev=1" : "&sent=1"));
}

export async function loginAction(form: FormData) {
  const identifier = field(form, "identifier").toLowerCase(), password = field(form, "password");
  const user = await prisma.user.findFirst({ where: { OR: [{ email: identifier }, { phone: identifier }, { username: identifier }] } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) redirect(loginError("The sign-in details did not match."));
  if (process.env.NODE_ENV !== "production") {
    await setSession(user);
    redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
  }
  let delivery: { devFallback: boolean };
  try { delivery = await issueOtp(user); }
  catch (error) { redirect(loginError(error instanceof Error ? error.message : "Unable to send a verification code.")); }
  redirect("/verify?user=" + user.id + (delivery.devFallback ? "&dev=1" : "&sent=1"));
}

export async function verifyOtpAction(form: FormData) {
  const userId = field(form, "userId"), code = field(form, "code");
  if (!/^\d{6}$/.test(code)) redirect("/verify?user=" + encodeURIComponent(userId) + "&error=Enter+the+six-digit+code");
  if (!(await consumeOtp(userId, code))) redirect("/verify?user=" + encodeURIComponent(userId) + "&error=That+code+is+invalid+or+expired");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, emailVerifiedAt: true, otpChannel: true } });
  if (!user) redirect("/login");
  if (user.otpChannel === "PHONE") await prisma.user.update({ where: { id: user.id }, data: { phoneVerifiedAt: new Date() } });
  else if (!user.emailVerifiedAt) await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  await prisma.auditLog.create({ data: { userId: user.id, event: "OTP_VERIFIED", ipAddress: await requestIp() } });
  await setSession(user);
  redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
}

export async function resendOtpAction(form: FormData) {
  const userId = field(form, "userId");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, phone: true, otpChannel: true } });
  if (!user) redirect("/login");
  let delivery: { devFallback: boolean };
  try { delivery = await issueOtp(user); }
  catch (error) { redirect("/verify?user=" + user.id + "&error=" + encodeURIComponent(error instanceof Error ? error.message : "Unable to send code.")); }
  redirect("/verify?user=" + user.id + (delivery.devFallback ? "&dev=1" : "&sent=1"));
}

export async function logoutAction() { await clearSession(); redirect("/"); }

export async function createCustomerAction(form: FormData) {
  await requireAdmin();
  const name = field(form, "name"), email = field(form, "email").toLowerCase(), phone = field(form, "phone") || null;
  const username = field(form, "username").toLowerCase() || null, password = field(form, "password");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || (username && !/^[a-z0-9._-]{3,30}$/.test(username))) redirect("/admin/customers?error=Check+the+name,+email,+username+and+password+fields");
  try {
    await prisma.user.create({ data: { name, email, phone, username, passwordHash: await bcrypt.hash(password, 12), emailVerifiedAt: new Date() } });
  } catch { redirect("/admin/customers?error=That+email,+phone+or+username+is+already+in+use"); }
  revalidatePath("/admin/customers");
  redirect("/admin/customers?updated=1");
}

export async function updateCustomerAction(form: FormData) {
  const admin = await requireAdmin(), id = field(form, "userId");
  const customer = await prisma.user.findUnique({ where: { id } });
  if (!customer || customer.role === "SUPER_ADMIN" || customer.id === admin.id) redirect("/admin/customers?error=Customer+account+not+found");
  const name = field(form, "name"), email = field(form, "email").toLowerCase(), phone = field(form, "phone") || null;
  const username = field(form, "username").toLowerCase() || null, password = field(form, "password");
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (username && !/^[a-z0-9._-]{3,30}$/.test(username)) || (password && password.length < 10)) redirect("/admin/customers?error=Check+the+customer+details+and+password");
  try {
    await prisma.user.update({ where: { id }, data: { name, email, phone, username, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) } });
  } catch { redirect("/admin/customers?error=That+email,+phone+or+username+is+already+in+use"); }
  revalidatePath("/admin/customers");
  redirect("/admin/customers?updated=1");
}

export async function deleteCustomerAction(form: FormData) {
  const admin = await requireAdmin(), id = field(form, "userId");
  const customer = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
  if (!customer || customer.role === "SUPER_ADMIN" || customer.id === admin.id) redirect("/admin/customers?error=This+account+cannot+be+deleted");
  await prisma.user.delete({ where: { id } });
  revalidatePath("/admin/customers");
  redirect("/admin/customers?updated=1");
}

export async function createBusinessAction(form: FormData) {
  const user = await requireUser();
  const name = field(form, "name"), category = field(form, "category"), city = field(form, "city"), phone = field(form, "phone"), description = field(form, "description");
  if (name.length < 2 || name.length > 120 || !category || category.length > 80 || !city || city.length > 80 || !phone || phone.length > 30 || description.length < 20 || description.length > 3000) redirect("/dashboard/new?error=Please+complete+all+required+fields");
  let slug = slugify(field(form, "slug") || name) || randomBytes(4).toString("hex");
  if (await prisma.business.findUnique({ where: { slug } })) slug += "-" + randomBytes(2).toString("hex");
  const services = form.getAll("services").map((value) => String(value).trim()).filter(Boolean).slice(0, 3);
  const faqs = readFaqs(form, 3);
  const gallery = await galleryImages(form, 3);
  const business = await prisma.business.create({
    data: { ownerId: user.id, name, slug, category, city, phone, description, locality: field(form, "locality") || null, tagline: field(form, "tagline") || null, email: field(form, "email") || user.email, whatsapp: field(form, "whatsapp") || null, address: field(form, "address") || null, website: externalUrl(field(form, "website")), instagram: externalUrl(field(form, "instagram")), facebook: externalUrl(field(form, "facebook")), linkedin: externalUrl(field(form, "linkedin")), businessHours: readBusinessHours(form), timeZone: field(form, "timeZone") || "Asia/Kolkata", template: "modern", theme: "ocean", services: { create: services.map((name, sortOrder) => ({ name, description: "Ask us about " + name + ".", sortOrder })) }, faqs: { create: faqs.map(([question, answer], sortOrder) => ({ question, answer, sortOrder })) }, gallery: { create: gallery.map((imageUrl, sortOrder) => ({ imageUrl, altText: name + " work " + (sortOrder + 1), sortOrder })) }, subscription: { create: { plan: "FREE", status: "ACTIVE" } } },
  });
  revalidatePath("/directory");
  redirect("/business/" + business.slug);
}

export async function updateBusinessAction(form: FormData) {
  const user = await requireUser(), id = field(form, "businessId");
  const business = await prisma.business.findUnique({ where: { id }, include: { subscription: true, gallery: true } });
  if (!business || (business.ownerId !== user.id && user.role !== "SUPER_ADMIN")) redirect("/dashboard");
  const plan = business.subscription?.plan === "GROWTH" || business.subscription?.plan === "PRO" ? business.subscription.plan : "FREE";
  const limit = plans[plan].limits.services;
  const services = form.getAll("services").map((value) => String(value).trim()).filter(Boolean).slice(0, limit);
  const galleryLimit = plans[plan].limits.gallery;
  const gallery = await galleryImages(form, galleryLimit);
  const faqs = readFaqs(form, 10);
  const allowedTemplates = plans[plan].limits.templates as readonly string[];
  const requestedTemplate = field(form, "template"), requestedTheme = field(form, "theme");
  const template = allowedTemplates.includes(requestedTemplate) ? requestedTemplate : "modern";
  const theme = plan === "FREE" ? "ocean" : ["ocean", "sunset", "lavender", "forest", "rose", "slate"].includes(requestedTheme) ? requestedTheme : "ocean";
  await prisma.$transaction(async (tx) => {
    await tx.business.update({ where: { id }, data: { name: field(form, "name"), category: field(form, "category"), city: field(form, "city"), locality: field(form, "locality") || null, tagline: field(form, "tagline") || null, description: field(form, "description"), phone: field(form, "phone"), whatsapp: field(form, "whatsapp") || null, email: field(form, "email") || null, website: externalUrl(field(form, "website")), address: field(form, "address") || null, instagram: externalUrl(field(form, "instagram")), facebook: externalUrl(field(form, "facebook")), linkedin: externalUrl(field(form, "linkedin")), businessHours: readBusinessHours(form), timeZone: field(form, "timeZone") || "Asia/Kolkata", template, theme, metaTitle: field(form, "metaTitle") || null, metaDescription: field(form, "metaDescription") || null } });
    await tx.service.deleteMany({ where: { businessId: id } });
    if (services.length) await tx.service.createMany({ data: services.map((name, sortOrder) => ({ businessId: id, name, description: "Learn more about " + name + ".", sortOrder })) });
    await tx.fAQ.deleteMany({ where: { businessId: id } });
    if (faqs.length) await tx.fAQ.createMany({ data: faqs.map(([question, answer], sortOrder) => ({ businessId: id, question, answer, sortOrder })) });
    await tx.galleryImage.deleteMany({ where: { businessId: id } });
    if (gallery.length) await tx.galleryImage.createMany({ data: gallery.map((imageUrl, sortOrder) => ({ businessId: id, imageUrl, altText: field(form, "name") + " work " + (sortOrder + 1), sortOrder })) });
  });
  const retainedImages = new Set(gallery);
  await Promise.all(business.gallery.filter((image) => /^\/uploads\/[a-f0-9]{36}\.(jpg|png|webp)$/.test(image.imageUrl) && !retainedImages.has(image.imageUrl)).map(async (image) => {
    try { await unlink(path.join(process.cwd(), "public", image.imageUrl.slice(1))); } catch { /* Missing files are already removed. */ }
  }));
  revalidatePath("/business/" + business.slug); revalidatePath("/directory");
  redirect("/dashboard");
}

export async function createLeadAction(form: FormData) {
  const businessId = field(form, "businessId"), slug = field(form, "slug"), name = field(form, "name"), phone = field(form, "phone"), body = field(form, "message");
  if (field(form, "companyWebsite")) redirect("/business/" + slug + "?lead=sent");
  const email = field(form, "email");
  if (!name || name.length > 100 || !phone || phone.length > 30 || body.length < 8 || body.length > 2000 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) redirect("/business/" + slug + "?lead=error");
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { slug: true, subscription: { select: { plan: true, status: true } } } });
  if (!business) redirect("/directory");
  const hasLeadInbox = business.subscription?.status === "ACTIVE" && (business.subscription.plan === "GROWTH" || business.subscription.plan === "PRO");
  if (!hasLeadInbox) redirect("/business/" + business.slug + "?lead=upgrade");
  const user = await currentUser();
  const ipAddress = await requestIp();
  if (ipAddress) {
    const recent = await prisma.lead.count({ where: { ipAddress, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
    if (recent >= 5) redirect("/business/" + business.slug + "?lead=error");
  }
  await prisma.lead.create({ data: { businessId, senderId: user?.id, ipAddress, name, phone, email: email || null, message: body } });
  redirect("/business/" + business.slug + "?lead=sent");
}

export async function reviewAction(form: FormData) {
  const user = await requireUser(), businessId = field(form, "businessId"), rating = Number(field(form, "rating"));
  const body = field(form, "body"), title = field(form, "title");
  if (rating < 1 || rating > 5 || body.length < 8 || body.length > 2000 || title.length > 120) redirect("/business/" + field(form, "slug"));
  const previousLead = await prisma.lead.findFirst({ where: { businessId, senderId: user.id } });
  await prisma.review.upsert({ where: { businessId_authorId: { businessId, authorId: user.id } }, update: { rating, title: title || null, body, isVerified: Boolean(previousLead) }, create: { businessId, authorId: user.id, rating, title: title || null, body, isVerified: Boolean(previousLead) } });
  redirect("/business/" + field(form, "slug") + "?review=pending");
}

export async function updateSecurityAction(form: FormData) {
  const user = await requireUser(), channel = field(form, "otpChannel");
  if (channel !== "EMAIL" && channel !== "PHONE") redirect("/dashboard/settings");
  if (channel === "PHONE" && process.env.NODE_ENV === "production") redirect("/dashboard/settings?error=SMS+delivery+is+not+configured+for+this+deployment");
  if (channel === "PHONE" && !user.phone) redirect("/dashboard/settings?error=Add+a+phone+number+first");
  await prisma.user.update({ where: { id: user.id }, data: { otpChannel: channel } });
  redirect("/dashboard/settings?saved=1");
}

export async function approveBusinessAction(form: FormData) {
  await requireAdmin(); const id = field(form, "businessId");
  await prisma.business.update({ where: { id }, data: { status: "APPROVED", isVerified: form.get("verified") === "on", isFeatured: form.get("featured") === "on" } });
  revalidatePath("/admin"); revalidatePath("/directory"); redirect("/admin");
}
export async function suspendBusinessAction(form: FormData) {
  await requireAdmin(); const id = field(form, "businessId");
  await prisma.business.update({ where: { id }, data: { status: "SUSPENDED" } });
  revalidatePath("/admin"); revalidatePath("/directory"); redirect("/admin");
}
export async function moderateReviewAction(form: FormData) {
  await requireAdmin(); const id = field(form, "reviewId");
  await prisma.review.update({ where: { id }, data: { isPublished: form.get("publish") === "on" } });
  revalidatePath("/admin"); redirect("/admin");
}
export async function updateLeadAction(form: FormData) {
  const user = await requireUser(), id = field(form, "leadId");
  const lead = await prisma.lead.findUnique({ where: { id }, select: { business: { select: { ownerId: true } } } });
  if (!lead || (lead.business.ownerId !== user.id && user.role !== "SUPER_ADMIN")) redirect("/dashboard/leads");
  await prisma.lead.update({ where: { id }, data: { status: field(form, "status") === "CONTACTED" ? "CONTACTED" : "NEW" } });
  revalidatePath("/dashboard/leads"); redirect("/dashboard/leads");
}

export async function changePlanAction(form: FormData) {
  await requireAdmin();
  const businessId = field(form, "businessId"), plan = field(form, "plan");
  if (!Object.prototype.hasOwnProperty.call(plans, plan)) redirect("/admin?error=Invalid+plan");
  const current = await prisma.subscription.findUnique({ where: { businessId }, select: { stripeSubscriptionId: true } });
  if (current?.stripeSubscriptionId) redirect("/admin?error=Stripe-linked+plans+must+be+changed+through+customer+billing");
  const key = plan as PlanKey;
  await prisma.subscription.upsert({ where: { businessId }, update: { plan: key, status: "ACTIVE" }, create: { businessId, plan: key, status: "ACTIVE" } });
  await prisma.business.update({ where: { id: businessId }, data: { platformBranding: key === "FREE", isFeatured: key === "PRO" } });
  revalidatePath("/admin"); redirect("/admin?plan=updated");
}

export async function updatePlanPriceAction(form: FormData) {
  await requireAdmin();
  const plan = field(form, "plan"), monthlyPrice = Number(field(form, "monthlyPrice")), yearlyPrice = Number(field(form, "yearlyPrice"));
  if (!Object.prototype.hasOwnProperty.call(plans, plan) || !Number.isInteger(monthlyPrice) || !Number.isInteger(yearlyPrice) || monthlyPrice < 0 || yearlyPrice < 0 || monthlyPrice > 100000 || yearlyPrice > 1000000) redirect("/admin?error=Enter+valid+whole-number+prices");
  await prisma.planPrice.upsert({ where: { plan }, update: { monthlyPrice, yearlyPrice }, create: { plan, monthlyPrice, yearlyPrice } });
  revalidatePath("/admin"); revalidatePath("/pricing"); redirect("/admin?prices=updated");
}

export async function createDirectoryTermAction(form: FormData) {
  await requireAdmin();
  const kind = field(form, "kind"), name = field(form, "name");
  if ((kind !== "CATEGORY" && kind !== "CITY") || name.length < 2 || name.length > 80) redirect("/admin?error=Enter+a+valid+category+or+city");
  const slug = slugify(name);
  if (!slug) redirect("/admin?error=Enter+a+valid+category+or+city");
  await prisma.directoryTerm.upsert({ where: { kind_slug: { kind, slug } }, update: { name }, create: { kind, name, slug } });
  revalidatePath("/admin"); revalidatePath("/directory"); redirect("/admin?terms=updated");
}

export async function deleteDirectoryTermAction(form: FormData) {
  await requireAdmin();
  const id = field(form, "termId");
  await prisma.directoryTerm.delete({ where: { id } });
  revalidatePath("/admin"); revalidatePath("/directory"); redirect("/admin?terms=updated");
}

export async function checkoutAction(form: FormData) {
  const user = await requireUser(), businessId = field(form, "businessId"), plan = field(form, "plan") as PlanKey;
  const interval = field(form, "interval") === "YEARLY" ? "YEARLY" : "MONTHLY";
  if (!Object.prototype.hasOwnProperty.call(plans, plan)) redirect("/pricing?error=Unknown+plan");
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { id: true, name: true, ownerId: true, subscription: true } });
  if (!business || (business.ownerId !== user.id && user.role !== "SUPER_ADMIN")) redirect("/dashboard");
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const usableStripeKey = (key.startsWith("sk_test_") || key.startsWith("sk_live_")) && !/placeholder|your[_ -]?key|replace/i.test(key);
  if (plan === "FREE") {
    if (usableStripeKey && business.subscription?.stripeSubscriptionId) {
      await new Stripe(key).subscriptions.update(business.subscription.stripeSubscriptionId, { cancel_at_period_end: true });
      redirect("/dashboard?plan=cancel-scheduled");
    }
    await prisma.subscription.upsert({ where: { businessId }, update: { plan, interval, status: "ACTIVE", stripeSubscriptionId: null, currentPeriodEnd: null }, create: { businessId, plan, interval, status: "ACTIVE" } });
    await prisma.business.update({ where: { id: businessId }, data: { platformBranding: true, isFeatured: false } });
    revalidatePath("/dashboard"); redirect("/dashboard?plan=updated");
  }
  if (!usableStripeKey) {
    if (process.env.NODE_ENV === "production") redirect("/pricing?error=Billing+is+not+configured");
    await prisma.subscription.upsert({ where: { businessId }, update: { plan, interval, status: "ACTIVE" }, create: { businessId, plan, interval, status: "ACTIVE" } });
    await prisma.business.update({ where: { id: businessId }, data: { platformBranding: false, isFeatured: plan === "PRO" } });
    revalidatePath("/dashboard"); redirect("/dashboard?plan=preview");
  }
  const stripe = new Stripe(key);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const savedPrice = await prisma.planPrice.findUnique({ where: { plan } });
  const amount = (interval === "YEARLY" ? savedPrice?.yearlyPrice ?? plans[plan].yearly : savedPrice?.monthlyPrice ?? plans[plan].monthly) * 100;
  if (business.subscription?.stripeSubscriptionId) {
    const existing = await stripe.subscriptions.retrieve(business.subscription.stripeSubscriptionId);
    const item = existing.items.data[0];
    if (item) {
      const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
      const price = await stripe.prices.create({ product, currency: "usd", unit_amount: amount, recurring: { interval: interval === "YEARLY" ? "year" : "month" } });
      await stripe.subscriptions.update(existing.id, { items: [{ id: item.id, price: price.id }], proration_behavior: "create_prorations", cancel_at_period_end: false, metadata: { businessId, plan, interval } });
      redirect("/dashboard?plan=change-pending");
    }
  }
  const session = await stripe.checkout.sessions.create({
    mode: "subscription", customer_email: user.email,
    line_items: [{ price_data: { currency: "usd", unit_amount: amount, recurring: { interval: interval === "YEARLY" ? "year" : "month" }, product_data: { name: "Neighbourhood " + plans[plan].name } }, quantity: 1 }],
    subscription_data: { metadata: { businessId, plan, interval } },
    metadata: { businessId, plan, interval }, success_url: appUrl + "/dashboard?checkout=success", cancel_url: appUrl + "/pricing?checkout=cancelled",
  });
  await prisma.subscription.upsert({ where: { businessId }, update: { plan, interval, status: "PENDING" }, create: { businessId, plan, interval, status: "PENDING" } });
  if (!session.url) redirect("/pricing?error=Checkout+could+not+be+started");
  redirect(session.url);
}
