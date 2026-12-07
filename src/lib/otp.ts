import "server-only";
import { createHash, randomInt } from "node:crypto";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { requestIp } from "@/lib/auth";

const digest = (code: string) => createHash("sha256").update(code).digest("hex");
export async function issueOtp(user: { id: string; email: string; phone: string | null; otpChannel: string }) {
  const since = new Date(Date.now() - 15 * 60_000);
  const recent = await prisma.otpCode.count({ where: { userId: user.id, createdAt: { gte: since } } });
  const latest = await prisma.otpCode.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  if (recent >= 5) throw new Error("Too many codes requested. Try again in 15 minutes.");
  if (latest && Date.now() - latest.createdAt.getTime() < 60_000) throw new Error("Please wait a minute before requesting another code.");
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
  if (user.otpChannel === "PHONE" && process.env.NODE_ENV === "production") throw new Error("Phone delivery requires a provider-specific SMS integration. Choose email verification for now.");
  if (user.otpChannel === "EMAIL" && !hasSmtp && process.env.NODE_ENV === "production") throw new Error("Email delivery is not configured.");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.otpCode.create({ data: { userId: user.id, codeHash: digest(code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
  await prisma.auditLog.create({ data: { userId: user.id, event: "OTP_ISSUED", ipAddress: await requestIp() } });
  if (user.otpChannel === "PHONE") {
    console.info("[Neighbourhood OTP] user=" + user.id + " channel=PHONE code=" + code);
    return { devFallback: true };
  }
  if (process.env.SMTP_HOST && process.env.SMTP_FROM) {
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 587), secure: Number(process.env.SMTP_PORT) === 465, auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
    await transport.sendMail({ from: process.env.SMTP_FROM, to: user.email, subject: "Your sign-in code", text: "Your Neighbourhood verification code is " + code + ". It expires in five minutes." });
    return { devFallback: false };
  }
  console.info("[Neighbourhood OTP] user=" + user.id + " channel=EMAIL code=" + code);
  return { devFallback: true };
}
export async function consumeOtp(userId: string, code: string) {
  const record = await prisma.otpCode.findFirst({ where: { userId, consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!record) return false;
  if (record.codeHash !== digest(code)) {
    await prisma.otpCode.updateMany({ where: { id: record.id, attempts: record.attempts, consumedAt: null }, data: { attempts: { increment: 1 } } });
    return false;
  }
  const updated = await prisma.otpCode.updateMany({ where: { id: record.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { consumedAt: new Date() } });
  return updated.count === 1;
}
