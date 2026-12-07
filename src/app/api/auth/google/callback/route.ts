import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { issueOtp } from "@/lib/otp";
import { setSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
type GoogleProfile = { sub: string; email: string; name: string; email_verified: boolean };
export async function GET(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin, code = request.nextUrl.searchParams.get("code"), state = request.nextUrl.searchParams.get("state");
  const jar = await cookies(), expected = jar.get("google_oauth_state")?.value;
  jar.delete("google_oauth_state");
  if (!code || !state || !expected || state !== expected || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.redirect(new URL("/login?error=Google+sign-in+could+not+be+verified", base));
  const redirectUri = base + "/api/auth/google/callback";
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: "authorization_code" }) });
  if (!tokenResponse.ok) return NextResponse.redirect(new URL("/login?error=Google+sign-in+failed", base));
  const token = await tokenResponse.json() as { access_token?: string };
  if (!token.access_token) return NextResponse.redirect(new URL("/login?error=Google+sign-in+failed", base));
  const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: "Bearer " + token.access_token } });
  if (!profileResponse.ok) return NextResponse.redirect(new URL("/login?error=Google+profile+could+not+be+read", base));
  const profile = await profileResponse.json() as GoogleProfile;
  if (!profile.email || !profile.email_verified) return NextResponse.redirect(new URL("/login?error=Use+a+verified+Google+email", base));
  let user = await prisma.user.findUnique({ where: { email: profile.email.toLowerCase() } });
  if (!user) user = await prisma.user.create({ data: { name: profile.name || "Google user", email: profile.email.toLowerCase(), passwordHash: randomBytes(48).toString("hex"), emailVerifiedAt: new Date(), otpChannel: "EMAIL" } });
  if (process.env.NODE_ENV !== "production") {
    await setSession(user);
    return NextResponse.redirect(new URL(user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard", base));
  }
  await issueOtp(user);
  return NextResponse.redirect(new URL("/verify?user=" + user.id + "&dev=1", base));
}
