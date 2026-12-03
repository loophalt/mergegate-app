/**
 * Per-repo settings — the website is the control plane.
 * GET  /api/settings?repo=owner/name   → current settings (defaults if unset)
 * POST /api/settings {repo, warn_threshold, fail_threshold, labels_enabled,
 *                     duplicates_enabled, ai_disclosure_required}
 */
import { NextRequest, NextResponse } from "next/server";
import { getSettings, upsertSettings, type RepoSettings } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const repo = req.nextUrl.searchParams.get("repo");
  if (!repo) {
    return NextResponse.json({ error: "repo query param required" }, { status: 400 });
  }
  try {
    return NextResponse.json(await getSettings(repo));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: Partial<RepoSettings> & { repo?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!body.repo || !/^[^/\s]+\/[^/\s]+$/.test(body.repo)) {
    return NextResponse.json({ error: "valid repo (owner/name) required" }, { status: 400 });
  }
  const warn = Number(body.warn_threshold ?? 35);
  if (!Number.isFinite(warn) || warn < 0 || warn > 100) {
    return NextResponse.json({ error: "warn_threshold must be 0–100" }, { status: 400 });
  }
  let fail: number | null = null;
  if (body.fail_threshold !== null && body.fail_threshold !== undefined) {
    fail = Number(body.fail_threshold);
    if (!Number.isFinite(fail) || fail < 0 || fail > 100) {
      return NextResponse.json({ error: "fail_threshold must be 0–100 or null" }, { status: 400 });
    }
  }
  try {
    const saved = await upsertSettings({
      repo: body.repo,
      warn_threshold: Math.round(warn),
      fail_threshold: fail === null ? null : Math.round(fail),
      labels_enabled: Boolean(body.labels_enabled),
      duplicates_enabled: Boolean(body.duplicates_enabled),
      ai_disclosure_required: Boolean(body.ai_disclosure_required),
    });
    return NextResponse.json(saved);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed" },
      { status: 500 }
    );
  }
}
