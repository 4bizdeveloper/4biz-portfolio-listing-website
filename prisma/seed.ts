import "dotenv/config";
import bcrypt from "bcryptjs";
import { createPrismaClient } from "../src/lib/create-prisma-client";

const prisma = createPrismaClient();

async function upsertAccount(config: { name: string; username?: string; email: string; phone: string; password: string; role: string }) {
  if (!config.email || !config.password) throw new Error("Seed account email and password must be set in .env.");
  const passwordHash = await bcrypt.hash(config.password, 12);
  return prisma.user.upsert({
    where: { email: config.email.toLowerCase() },
    update: { name: config.name, username: config.username, phone: config.phone, passwordHash, role: config.role },
    create: { name: config.name, username: config.username, email: config.email.toLowerCase(), phone: config.phone, passwordHash, role: config.role, emailVerifiedAt: new Date() },
  });
}

async function main() {
  await upsertAccount({
    name: process.env.SUPER_ADMIN_NAME ?? "Platform Administrator",
    username: process.env.SUPER_ADMIN_USERNAME ?? "admin",
    email: process.env.SUPER_ADMIN_EMAIL ?? "admin@example.com",
    phone: process.env.SUPER_ADMIN_PHONE ?? "+15550001001",
    password: process.env.SUPER_ADMIN_PASSWORD ?? "Admin!ChangeMe123",
    role: "SUPER_ADMIN",
  });
  const owner = await upsertAccount({
    name: process.env.SAMPLE_CUSTOMER_NAME ?? "Aarav Menon",
    email: process.env.SAMPLE_CUSTOMER_EMAIL ?? "owner@example.com",
    phone: process.env.SAMPLE_CUSTOMER_PHONE ?? "+15550001002",
    password: process.env.SAMPLE_CUSTOMER_PASSWORD ?? "Owner!ChangeMe123",
    role: "CUSTOMER",
  });
  const business = await prisma.business.upsert({
    where: { slug: process.env.SAMPLE_BUSINESS_SLUG ?? "palm-and-pine-studio" },
    update: { ownerId: owner.id },
    create: {
      ownerId: owner.id,
      name: process.env.SAMPLE_BUSINESS_NAME ?? "Palm & Pine Studio",
      slug: process.env.SAMPLE_BUSINESS_SLUG ?? "palm-and-pine-studio",
      category: "Interior Design", city: "Kozhikode", locality: "West Hill",
      tagline: "Thoughtful spaces, made for living.",
      description: "Palm & Pine is an independent interior design studio creating calm, considered homes and welcoming workspaces across Kozhikode.",
      phone: process.env.SAMPLE_CUSTOMER_PHONE ?? "+15550001002",
      whatsapp: process.env.SAMPLE_CUSTOMER_PHONE ?? "+15550001002",
      address: "West Hill, Kozhikode, Kerala", status: "APPROVED", isVerified: true,
      services: { create: [
        { name: "Residential interiors", description: "Full room planning, material selection and styling.", price: "From ₹1,500 / sq ft", sortOrder: 0 },
        { name: "Space consultation", description: "A focused one-to-one session for your next project.", price: "From ₹2,500", sortOrder: 1 },
      ] },
      faqs: { create: [
        { question: "Which areas do you serve?", answer: "We work across Kozhikode and nearby towns.", sortOrder: 0 },
        { question: "How do I get started?", answer: "Send us a note about your space and we will arrange a first conversation.", sortOrder: 1 },
      ] },
    },
  });
  await prisma.subscription.upsert({
    where: { businessId: business.id }, update: {},
    create: { businessId: business.id, plan: "GROWTH", status: "ACTIVE" },
  });
  for (const price of [{ plan: "FREE", monthlyPrice: 0, yearlyPrice: 0 }, { plan: "GROWTH", monthlyPrice: 19, yearlyPrice: 190 }, { plan: "PRO", monthlyPrice: 49, yearlyPrice: 490 }]) {
    await prisma.planPrice.upsert({ where: { plan: price.plan }, update: {}, create: price });
  }
  for (const term of [{ kind: "CATEGORY", name: "Interior Design" }, { kind: "CITY", name: "Kozhikode" }]) {
    const slug = term.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await prisma.directoryTerm.upsert({ where: { kind_slug: { kind: term.kind, slug } }, update: { name: term.name }, create: { ...term, slug } });
  }
}

main().then(() => prisma.$disconnect()).catch(async (error: unknown) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
