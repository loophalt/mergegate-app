/**
 * Starts the GitHub OAuth flow. When GITHUB_OAUTH_CLIENT_ID is not configured
 * yet, redirects to /login which shows the clear "setup pending" state —
 * no fake login is ever performed.
 */
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { oauthConfigured } from "@/lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!oauthConfigured()) {
    return NextResponse.redirect(new URL("/login?state=setup-pending", req.url));
  }
  const state = randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_OAUTH_CLIENT_ID!,
    state,
    scope: "read:user",
  });
  const res = NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`
  );
  res.cookies.set("mg_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 600,
  });
  return res;
}
