import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const cookieName = "neighbourhood_session";
const authSecret = process.env.AUTH_SECRET ?? "unsafe-development-secret-change-before-deploy";
if (process.env.NODE_ENV === "production" && (!process.env.AUTH_SECRET || authSecret.length < 32)) throw new Error("Set AUTH_SECRET to a unique random value of at least 32 characters before deploying.");
const secret = new TextEncoder().encode(authSecret);

export async function setSession(user: { id: string; role: string }) {
  const token = await new SignJWT({ role: user.role }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(secret);
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 604800 });
}
export async function clearSession() { (await cookies()).delete(cookieName); }
export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    return await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, name: true, email: true, phone: true, role: true, otpChannel: true } });
  } catch { return null; }
}
export async function requireUser() { const user = await currentUser(); if (!user) redirect("/login"); return user; }
export async function requireAdmin() { const user = await requireUser(); if (user.role !== "SUPER_ADMIN") redirect("/dashboard"); return user; }
export async function requestIp() { const h = await headers(); return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null; }
