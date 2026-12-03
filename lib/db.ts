/**
 * Turso (libSQL) storage for MergeGate.
 *
 * Tables (all prefixed mergegate_):
 *   mergegate_installations        — GitHub App installations seen via webhook
 *   mergegate_installation_repos   — repos belonging to an installation
 *   mergegate_repo_settings        — per-repo settings, controlled from the
 *                                    dashboard (replaces any config file)
 *   mergegate_analyses             — one row per analysed PR
 *
 * Schema is created lazily (CREATE TABLE IF NOT EXISTS). When the analyses
 * table is empty it is seeded with the real Loophalt dogfood results,
 * clearly marked source='demo'.
 */
import { createClient, type Client } from "@libsql/client";
import { DEMO_ANALYSES, DEMO_REPO } from "./seed";
import type { MergeGateConfig } from "./mergegate";
import { DEFAULT_CONFIG } from "./mergegate";

let client: Client | null = null;
let ready: Promise<void> | null = null;

export function db(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("TURSO_DATABASE_URL is not set");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS mergegate_installations (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     github_installation_id INTEGER UNIQUE,
     account_login TEXT,
     account_type TEXT,
     demo INTEGER DEFAULT 0,
     created_at TEXT DEFAULT (datetime('now')),
     updated_at TEXT DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS mergegate_installation_repos (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     installation_id INTEGER,
     repo_full_name TEXT UNIQUE,
     demo INTEGER DEFAULT 0,
     created_at TEXT DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS mergegate_repo_settings (
     repo TEXT PRIMARY KEY,
     warn_threshold INTEGER DEFAULT 35,
     fail_threshold INTEGER,
     labels_enabled INTEGER DEFAULT 1,
     duplicates_enabled INTEGER DEFAULT 1,
     ai_disclosure_required INTEGER DEFAULT 0,
     updated_at TEXT DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS mergegate_analyses (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     repo TEXT,
     pr_number INTEGER,
     title TEXT,
     author TEXT,
     score INTEGER,
     band TEXT,
     signals_json TEXT,
     files_json TEXT,
     refs_json TEXT,
     duplicate_suspect INTEGER DEFAULT 0,
     duplicates_json TEXT,
     ai_required INTEGER DEFAULT 0,
     ai_present INTEGER DEFAULT 0,
     ai_ok INTEGER DEFAULT 1,
     conclusion TEXT,
     source TEXT DEFAULT 'webhook',
     note TEXT,
     created_at TEXT DEFAULT (datetime('now'))
   )`,
];

export function ensureDb(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const c = db();
      for (const sql of SCHEMA) await c.execute(sql);
      await seedDemoIfEmpty();
    })().catch((e) => {
      ready = null; // allow retry on next request
      throw e;
    });
  }
  return ready;
}

async function seedDemoIfEmpty(): Promise<void> {
  const c = db();
  const count = await c.execute("SELECT COUNT(*) AS n FROM mergegate_analyses");
  if (Number(count.rows[0].n) > 0) return;

  // Demo installation: the loophalt org + its scanner repo (dogfood target).
  await c.execute({
    sql: "INSERT OR IGNORE INTO mergegate_installations (github_installation_id, account_login, account_type, demo) VALUES (?, ?, ?, 1)",
    args: [0, "loophalt", "Organization"],
  });
  const inst = await c.execute(
    "SELECT id FROM mergegate_installations WHERE github_installation_id = 0"
  );
  const instId = Number(inst.rows[0].id);
  await c.execute({
    sql: "INSERT OR IGNORE INTO mergegate_installation_repos (installation_id, repo_full_name, demo) VALUES (?, ?, 1)",
    args: [instId, DEMO_REPO],
  });
  await c.execute({
    sql: "INSERT OR IGNORE INTO mergegate_repo_settings (repo) VALUES (?)",
    args: [DEMO_REPO],
  });

  for (const a of DEMO_ANALYSES) {
    const signals = a.firedSignal
      ? [{ name: "no_verification_section", points: 10, max: 10, evidence: a.firedSignal, disabled: false }]
      : [];
    const dups = a.duplicates.map((d) => ({
      prs: [a.pr_number, d.other].sort((x, y) => x - y),
      same_issues: [],
      file_overlap: 0,
      title_similarity: 0,
      reasons: d.reasons,
    }));
    await c.execute({
      sql: `INSERT INTO mergegate_analyses
            (repo, pr_number, title, author, score, band, signals_json, files_json,
             refs_json, duplicate_suspect, duplicates_json, ai_required, ai_present,
             ai_ok, conclusion, source, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, 'success', 'demo', ?)`,
      args: [
        DEMO_REPO,
        a.pr_number,
        a.title,
        a.author,
        a.score,
        "low",
        JSON.stringify(signals),
        "[]",
        "[]",
        a.duplicates.length ? 1 : 0,
        JSON.stringify(dups),
        "Demo data — real MergeGate dogfood run on loophalt/loophalt, 2026-12-03 (read-only).",
      ],
    });
  }
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export interface InstallationRow {
  id: number;
  github_installation_id: number | null;
  account_login: string | null;
  account_type: string | null;
  demo: number;
  created_at: string;
  repos: string[];
}

export async function getInstallations(): Promise<InstallationRow[]> {
  await ensureDb();
  const c = db();
  const insts = await c.execute(
    "SELECT * FROM mergegate_installations ORDER BY demo DESC, account_login"
  );
  const repos = await c.execute(
    "SELECT installation_id, repo_full_name FROM mergegate_installation_repos ORDER BY repo_full_name"
  );
  const byInst = new Map<number, string[]>();
  for (const r of repos.rows) {
    const k = Number(r.installation_id);
    if (!byInst.has(k)) byInst.set(k, []);
    byInst.get(k)!.push(String(r.repo_full_name));
  }
  return insts.rows.map((r) => ({
    id: Number(r.id),
    github_installation_id:
      r.github_installation_id === null ? null : Number(r.github_installation_id),
    account_login: r.account_login as string | null,
    account_type: r.account_type as string | null,
    demo: Number(r.demo),
    created_at: String(r.created_at),
    repos: byInst.get(Number(r.id)) || [],
  }));
}

export interface AnalysisRow {
  id: number;
  repo: string;
  pr_number: number;
  title: string;
  author: string;
  score: number;
  band: string;
  duplicate_suspect: number;
  duplicates_json: string | null;
  ai_required: number;
  ai_present: number;
  ai_ok: number;
  conclusion: string | null;
  source: string;
  note: string | null;
  created_at: string;
}

export async function getRecentAnalyses(limit = 50): Promise<AnalysisRow[]> {
  await ensureDb();
  const res = await db().execute({
    sql: "SELECT * FROM mergegate_analyses ORDER BY id DESC LIMIT ?",
    args: [limit],
  });
  return res.rows.map((r) => ({
    id: Number(r.id),
    repo: String(r.repo),
    pr_number: Number(r.pr_number),
    title: String(r.title || ""),
    author: String(r.author || ""),
    score: Number(r.score),
    band: String(r.band),
    duplicate_suspect: Number(r.duplicate_suspect),
    duplicates_json: (r.duplicates_json as string) || null,
    ai_required: Number(r.ai_required),
    ai_present: Number(r.ai_present),
    ai_ok: Number(r.ai_ok),
    conclusion: (r.conclusion as string) || null,
    source: String(r.source),
    note: (r.note as string) || null,
    created_at: String(r.created_at),
  }));
}

export interface RepoSettings {
  repo: string;
  warn_threshold: number;
  fail_threshold: number | null;
  labels_enabled: boolean;
  duplicates_enabled: boolean;
  ai_disclosure_required: boolean;
  updated_at?: string;
}

export function defaultSettings(repo: string): RepoSettings {
  return {
    repo,
    warn_threshold: 35,
    fail_threshold: null,
    labels_enabled: true,
    duplicates_enabled: true,
    ai_disclosure_required: false,
  };
}

export async function getSettings(repo: string): Promise<RepoSettings> {
  await ensureDb();
  const res = await db().execute({
    sql: "SELECT * FROM mergegate_repo_settings WHERE repo = ?",
    args: [repo],
  });
  if (!res.rows.length) return defaultSettings(repo);
  const r = res.rows[0];
  return {
    repo,
    warn_threshold: Number(r.warn_threshold ?? 35),
    fail_threshold: r.fail_threshold === null ? null : Number(r.fail_threshold),
    labels_enabled: Number(r.labels_enabled) === 1,
    duplicates_enabled: Number(r.duplicates_enabled) === 1,
    ai_disclosure_required: Number(r.ai_disclosure_required) === 1,
    updated_at: String(r.updated_at || ""),
  };
}

export async function upsertSettings(s: RepoSettings): Promise<RepoSettings> {
  await ensureDb();
  await db().execute({
    sql: `INSERT INTO mergegate_repo_settings
            (repo, warn_threshold, fail_threshold, labels_enabled, duplicates_enabled, ai_disclosure_required, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(repo) DO UPDATE SET
            warn_threshold = excluded.warn_threshold,
            fail_threshold = excluded.fail_threshold,
            labels_enabled = excluded.labels_enabled,
            duplicates_enabled = excluded.duplicates_enabled,
            ai_disclosure_required = excluded.ai_disclosure_required,
            updated_at = datetime('now')`,
    args: [
      s.repo,
      s.warn_threshold,
      s.fail_threshold,
      s.labels_enabled ? 1 : 0,
      s.duplicates_enabled ? 1 : 0,
      s.ai_disclosure_required ? 1 : 0,
    ],
  });
  return getSettings(s.repo);
}

/** All repos the dashboard should show settings for. */
export async function getKnownRepos(): Promise<string[]> {
  await ensureDb();
  const c = db();
  const res = await c.execute(
    `SELECT repo_full_name AS repo FROM mergegate_installation_repos
     UNION SELECT repo FROM mergegate_repo_settings
     UNION SELECT DISTINCT repo FROM mergegate_analyses
     ORDER BY repo`
  );
  return res.rows.map((r) => String(r.repo));
}

/** Build the engine config for a repo from its dashboard settings. */
export function settingsToConfig(s: RepoSettings): MergeGateConfig {
  return {
    thresholds: { warn: s.warn_threshold, fail: s.fail_threshold },
    labels: { enabled: s.labels_enabled },
    ai_disclosure: { required: s.ai_disclosure_required, label: DEFAULT_CONFIG.ai_disclosure.label },
    disabled_signals: [],
    weights: {},
    duplicates_enabled: s.duplicates_enabled,
  };
}

export interface NewAnalysis {
  repo: string;
  pr_number: number;
  title: string;
  author: string;
  score: number;
  band: string;
  signals_json: string;
  files_json: string;
  refs_json: string;
  duplicate_suspect: boolean;
  duplicates_json: string;
  ai_required: boolean;
  ai_present: boolean;
  ai_ok: boolean;
  conclusion: string;
  source: string;
  note?: string | null;
}

export async function insertAnalysis(a: NewAnalysis): Promise<void> {
  await ensureDb();
  await db().execute({
    sql: `INSERT INTO mergegate_analyses
            (repo, pr_number, title, author, score, band, signals_json, files_json,
             refs_json, duplicate_suspect, duplicates_json, ai_required, ai_present,
             ai_ok, conclusion, source, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      a.repo, a.pr_number, a.title, a.author, a.score, a.band, a.signals_json,
      a.files_json, a.refs_json, a.duplicate_suspect ? 1 : 0, a.duplicates_json,
      a.ai_required ? 1 : 0, a.ai_present ? 1 : 0, a.ai_ok ? 1 : 0,
      a.conclusion, a.source, a.note ?? null,
    ],
  });
}

/** Stored analyses for a repo, rebuilt into pseudo-normalized PRs so the
 *  duplicate detector can compare a payload-only webhook PR against them. */
export async function getStoredPrsForRepo(repo: string): Promise<
  { number: number; title: string; files: string[]; strong_refs: number[] }[]
> {
  await ensureDb();
  const res = await db().execute({
    sql: `SELECT pr_number, title, files_json, refs_json FROM mergegate_analyses
          WHERE repo = ? ORDER BY id DESC LIMIT 100`,
    args: [repo],
  });
  const seen = new Map<number, { number: number; title: string; files: string[]; strong_refs: number[] }>();
  for (const r of res.rows) {
    const n = Number(r.pr_number);
    if (seen.has(n)) continue;
    let files: string[] = [];
    let refs: number[] = [];
    try { files = JSON.parse(String(r.files_json || "[]")); } catch { /* ignore */ }
    try { refs = JSON.parse(String(r.refs_json || "[]")); } catch { /* ignore */ }
    seen.set(n, { number: n, title: String(r.title || ""), files, strong_refs: refs });
  }
  return [...seen.values()];
}

export async function recordInstallation(
  installationId: number,
  accountLogin: string,
  accountType: string,
  repos: string[]
): Promise<void> {
  await ensureDb();
  const c = db();
  await c.execute({
    sql: `INSERT INTO mergegate_installations (github_installation_id, account_login, account_type)
          VALUES (?, ?, ?)
          ON CONFLICT(github_installation_id) DO UPDATE SET
            account_login = excluded.account_login,
            account_type = excluded.account_type,
            updated_at = datetime('now')`,
    args: [installationId, accountLogin, accountType],
  });
  const row = await c.execute({
    sql: "SELECT id FROM mergegate_installations WHERE github_installation_id = ?",
    args: [installationId],
  });
  const id = Number(row.rows[0].id);
  for (const repo of repos) {
    await c.execute({
      sql: "INSERT OR IGNORE INTO mergegate_installation_repos (installation_id, repo_full_name) VALUES (?, ?)",
      args: [id, repo],
    });
  }
}

export async function removeInstallation(installationId: number): Promise<void> {
  await ensureDb();
  const c = db();
  const row = await c.execute({
    sql: "SELECT id FROM mergegate_installations WHERE github_installation_id = ?",
    args: [installationId],
  });
  if (!row.rows.length) return;
  const id = Number(row.rows[0].id);
  await c.execute({ sql: "DELETE FROM mergegate_installation_repos WHERE installation_id = ?", args: [id] });
  await c.execute({ sql: "DELETE FROM mergegate_installations WHERE id = ?", args: [id] });
}
