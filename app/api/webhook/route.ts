/**
 * GitHub webhook endpoint.
 *
 * - Verifies the X-Hub-Signature-256 signature when GITHUB_WEBHOOK_SECRET is
 *   set. When it is NOT set (v1, before the GitHub App is created), payloads
 *   are accepted in dev mode and that fact is logged + stored on the row.
 * - installation events: record/remove installations and their repos.
 * - pull_request events (opened/reopened/synchronize): run the MergeGate
 *   analysis with the repo's DASHBOARD settings (mergegate_repo_settings),
 *   store the analysis, and — when GitHub App credentials exist — post/update
 *   the summary comment, apply labels, and create the check run.
 *   Without App credentials the analysis runs on the webhook payload alone
 *   and the row is marked source='payload-only' with an explanatory note.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ensureDb,
  getSettings,
  settingsToConfig,
  insertAnalysis,
  recordInstallation,
  removeInstallation,
  getStoredPrsForRepo,
} from "@/lib/db";
import {
  normalizePr,
  scorePr,
  findDuplicates,
  duplicatesFor,
  renderComment,
  suggestedLabels,
  checkConclusion,
  type NormalizedPr,
} from "@/lib/mergegate";
import {
  appConfigured,
  getInstallationToken,
  fetchPrFull,
  ghGetAll,
  upsertComment,
  addLabels,
  createCheckRun,
} from "@/lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function signatureValid(rawBody: string, signature: string | null): boolean {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return true; // dev mode — caller logs it
  if (!signature) return false;
  const expected =
    "sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const event = req.headers.get("x-github-event") || "";
  const signature = req.headers.get("x-hub-signature-256");
  const secretSet = Boolean(process.env.GITHUB_WEBHOOK_SECRET);

  if (!signatureValid(rawBody, signature)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  if (!secretSet) {
    console.log(
      "[mergegate] GITHUB_WEBHOOK_SECRET not set — accepting webhook in dev mode (no signature verification)"
    );
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  try {
    await ensureDb();

    // ---- installation lifecycle -------------------------------------------
    if (event === "installation") {
      const installationId = payload.installation?.id;
      const login = payload.installation?.account?.login || "";
      const type = payload.installation?.account?.type || "";
      if (payload.action === "created" && installationId) {
        const repos = (payload.repositories || []).map(
          (r: any) => r.full_name
        ) as string[];
        await recordInstallation(installationId, login, type, repos);
        return NextResponse.json({ ok: true, recorded: installationId, repos: repos.length });
      }
      if (payload.action === "deleted" && installationId) {
        await removeInstallation(installationId);
        return NextResponse.json({ ok: true, removed: installationId });
      }
      return NextResponse.json({ ok: true, ignored: payload.action });
    }

    if (event === "installation_repositories" && payload.installation?.id) {
      const repos = [
        ...(payload.repositories_added || []).map((r: any) => r.full_name),
      ] as string[];
      await recordInstallation(
        payload.installation.id,
        payload.installation?.account?.login || "",
        payload.installation?.account?.type || "",
        repos
      );
      return NextResponse.json({ ok: true, added: repos.length });
    }

    // ---- pull requests ------------------------------------------------------
    if (event === "pull_request") {
      const action = payload.action;
      if (!["opened", "reopened", "synchronize"].includes(action)) {
        return NextResponse.json({ ok: true, ignored: action });
      }
      const repo: string = payload.repository?.full_name || "";
      const prNumber: number = payload.pull_request?.number;
      const installationId: number | undefined = payload.installation?.id;
      if (!repo || !prNumber) {
        return NextResponse.json({ error: "missing repo or PR number" }, { status: 400 });
      }

      const settings = await getSettings(repo);
      const config = settingsToConfig(settings);
      const canUseApp = appConfigured() && installationId;

      let pr: NormalizedPr;
      let allPrs: NormalizedPr[] = [];
      let source = "webhook";
      let note: string | null = null;
      let token: string | null = null;
      let headSha: string | null = payload.pull_request?.head?.sha || null;

      if (canUseApp) {
        token = await getInstallationToken(installationId!);
        const full = await fetchPrFull(token, repo, prNumber);
        if (!full) {
          return NextResponse.json({ error: "PR not found via API" }, { status: 404 });
        }
        pr = full;
        if (config.duplicates_enabled) {
          const rawOthers = await ghGetAll(token, `/repos/${repo}/pulls?state=open`);
          for (const raw of rawOthers) {
            const f = await fetchPrFull(token, repo, raw.number);
            if (f) allPrs.push(f);
          }
        } else {
          allPrs = [pr];
        }
      } else {
        // Payload-only mode: no App credentials (or no installation id), so
        // analyse what the webhook carried and skip all posting.
        source = "payload-only";
        note =
          "GitHub App credentials not configured — analysed from the webhook payload alone; summary comment, labels and check run were skipped. Duplicate detection compared against previously stored analyses for this repo.";
        pr = normalizePr(payload.pull_request, [], []);
        if (config.duplicates_enabled) {
          const stored = await getStoredPrsForRepo(repo);
          allPrs = [
            pr,
            ...stored
              .filter((s) => s.number !== prNumber)
              .map(
                (s): NormalizedPr => ({
                  number: s.number,
                  title: s.title,
                  body: "",
                  labels: [],
                  author: "",
                  author_association: "",
                  additions: 0,
                  deletions: 0,
                  changed_files: s.files.length,
                  draft: false,
                  branch: "",
                  files: s.files.map((filename) => ({ filename, additions: 0, deletions: 0 })),
                  commits: [],
                  strong_refs: s.strong_refs,
                  any_refs: s.strong_refs,
                  html_url: "",
                })
              ),
          ];
        } else {
          allPrs = [pr];
        }
      }

      const pairs = config.duplicates_enabled ? findDuplicates(allPrs) : [];
      const myPairs = duplicatesFor(pairs, prNumber);
      const result = scorePr(pr, config);
      const conclusion = checkConclusion(result, config);

      // Side effects — only with a real installation token.
      if (token) {
        const body = renderComment(result, myPairs, config);
        await upsertComment(token, repo, prNumber, body);
        if (config.labels.enabled) {
          await addLabels(token, repo, prNumber, suggestedLabels(result, myPairs));
        }
        if (headSha) {
          await createCheckRun(
            token,
            repo,
            headSha,
            conclusion,
            `Slop score ${result.score}/100 (${result.band})`,
            body
          );
        }
      }

      await insertAnalysis({
        repo,
        pr_number: prNumber,
        title: pr.title,
        author: pr.author,
        score: result.score,
        band: result.band,
        signals_json: JSON.stringify(result.signals),
        files_json: JSON.stringify(pr.files.map((f) => f.filename)),
        refs_json: JSON.stringify(pr.strong_refs),
        duplicate_suspect: myPairs.length > 0,
        duplicates_json: JSON.stringify(myPairs),
        ai_required: result.ai_disclosure.required,
        ai_present: result.ai_disclosure.present,
        ai_ok: result.ai_disclosure.ok,
        conclusion,
        source,
        note,
      });

      return NextResponse.json({
        ok: true,
        repo,
        pr: prNumber,
        score: result.score,
        band: result.band,
        duplicates: myPairs.length,
        conclusion,
        source,
      });
    }

    return NextResponse.json({ ok: true, ignored: event });
  } catch (e) {
    console.error("[mergegate] webhook error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "webhook failed" },
      { status: 500 }
    );
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
