/**
 * GitHub OAuth callback: exchanges the code, loads the user, and sets the
 * signed session cookie. Only reachable once OAuth env vars are configured.
 */
import { NextRequest, NextResponse } from "next/server";
import { oauthConfigured } from "@/lib/github";
import { SESSION_COOKIE, signSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!oauthConfigured()) {
    return NextResponse.redirect(new URL("/login?state=setup-pending", req.url));
  }
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("mg_oauth_state")?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/login?state=error", req.url));
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_OAUTH_CLIENT_ID,
      client_secret: process.env.GITHUB_OAUTH_CLIENT_SECRET,
      code,
    }),
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(new URL("/login?state=error", req.url));
  }

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "mergegate-app/0.1.0",
    },
  });
  if (!userRes.ok) {
    return NextResponse.redirect(new URL("/login?state=error", req.url));
  }
  const user = (await userRes.json()) as { login: string; avatar_url?: string };

  const res = NextResponse.redirect(new URL("/dashboard", req.url));
  res.cookies.set(SESSION_COOKIE, signSession({ login: user.login, avatar_url: user.avatar_url }), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  res.cookies.delete("mg_oauth_state");
  return res;
}
