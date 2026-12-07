import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export async function GET() {
  const id = process.env.GOOGLE_CLIENT_ID, redirectUri = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000") + "/api/auth/google/callback";
  if (!id) return NextResponse.redirect(new URL("/login?error=Google+sign-in+is+not+configured", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  const state = randomBytes(24).toString("hex");
  (await cookies()).set("google_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", id); url.searchParams.set("redirect_uri", redirectUri); url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile"); url.searchParams.set("state", state); url.searchParams.set("prompt", "select_account");
  return NextResponse.redirect(url);
}
