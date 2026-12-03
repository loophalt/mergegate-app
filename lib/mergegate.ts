/**
 * MergeGate engine — faithful TypeScript port of mergegate.py (v0.1.0).
 *
 * Scores incoming pull requests for AI-slop signals, detects duplicate /
 * competing PRs, and enforces a repo's AI-disclosure policy. Every point of
 * the slop score comes from a named, weighted, documented signal. No black box.
 *
 * The only intentional difference from the Python original: configuration is
 * supplied by the caller (the web app reads it from the database — the
 * repo_settings table — instead of a .mergegate.yml file).
 */

export const VERSION = "0.1.0";

// ---------------------------------------------------------------------------
// Constants (identical to mergegate.py)
// ---------------------------------------------------------------------------

export const GENERIC_PHRASES = [
  "this pr introduces",
  "this pull request introduces",
  "this pr aims to",
  "this pull request aims to",
  "comprehensive solution",
  "robust solution",
  "seamless integration",
  "seamlessly integrates",
  "cutting-edge",
  "cutting edge",
  "in today's fast-paced",
  "furthermore, this",
  "additionally, this pr",
  "overall, this pr",
  "happy to make any changes",
  "please let me know if you",
  "delve into",
  "leverages the power of",
];

export const GENERIC_COMMIT_RE =
  /^(update[sd]?|fix(es|ed)?|changes?|commits?|wip|misc|stuff|test|minor changes|fixes|code cleanup|updates? files?)\.?$/i;

export const TEST_PATH_RE =
  /(^|\/)(tests?|__tests__|spec|specs|testing)(\/|$)|(_test|\.test|\.spec|test_|_spec)\.[a-z0-9]+$|(^|\/)test_[^/]+\.[a-z0-9]+$/i;

export const CODE_EXTS = new Set([
  ".py", ".js", ".jsx", ".ts", ".tsx", ".go", ".rs", ".java", ".rb",
  ".php", ".c", ".h", ".cpp", ".cc", ".cs", ".kt", ".kts", ".swift",
  ".scala", ".sh", ".bash", ".zsh", ".pl", ".lua", ".m", ".mm",
]);

export const VERIFY_KEYWORDS = [
  "how to test", "how i tested", "testing done", "tests run",
  "test plan", "verified", "verification", "steps to reproduce",
  "screenshot", "demo", "tested with", "tested on", "i tested",
];

const STRONG_REF_RE =
  /\b(?:fix(?:es|ed)?|close(?:s|d)?|resolve(?:s|d)?)\s+#(\d+)/gi;
const ANY_REF_RE = /#(\d+)/g;
const BRANCH_NUM_RE = /(?:^|[-_/])(\d{1,6})(?:[-_/]|$)/g;

export const AI_DISCLOSURE_PATTERNS: RegExp[] = [
  /ai disclosure/i,
  /generated (?:by|with) (?:ai|claude|chatgpt|gpt|copilot|an llm)/i,
  /-\s*\[x\][^\n]*(ai|llm|chatgpt|claude|copilot)/i,
  /(?:assisted|written|authored) (?:by|with) (?:ai|claude|chatgpt|gpt|copilot|an llm)/i,
  /🤖/,
];

export interface MergeGateConfig {
  thresholds: { warn: number; fail: number | null };
  labels: { enabled: boolean };
  ai_disclosure: { required: boolean; label: string };
  disabled_signals: string[];
  weights: Record<string, number>;
  /** Web-app extension: the Python config has no duplicates toggle; the
   *  dashboard adds one. Honoured by the webhook driver, not by scorePr. */
  duplicates_enabled: boolean;
}

export const DEFAULT_CONFIG: MergeGateConfig = {
  thresholds: { warn: 35, fail: null },
  labels: { enabled: true },
  ai_disclosure: { required: false, label: "ai-generated" },
  disabled_signals: [],
  weights: {},
  duplicates_enabled: true,
};

export const SIGNAL_WEIGHTS: Record<string, number> = {
  huge_diff_thin_description: 20,
  no_tests: 20,
  generic_description: 15,
  first_time_huge_pr: 15,
  generic_commits: 10,
  no_linked_issue: 10,
  no_verification_section: 10,
};

/** Python's round() is banker's rounding — match it exactly. */
export function pyRound(x: number): number {
  const floor = Math.floor(x);
  const diff = x - floor;
  if (Math.abs(diff - 0.5) < 1e-9) {
    return floor % 2 === 0 ? floor : floor + 1;
  }
  return Math.round(x);
}

// ---------------------------------------------------------------------------
// PR helpers
// ---------------------------------------------------------------------------

export interface PrFile {
  filename: string;
  additions: number;
  deletions: number;
}

export interface NormalizedPr {
  number: number;
  title: string;
  body: string;
  labels: string[];
  author: string;
  author_association: string;
  additions: number;
  deletions: number;
  changed_files: number;
  draft: boolean;
  branch: string;
  files: PrFile[];
  commits: string[];
  strong_refs: number[];
  any_refs: number[];
  html_url: string;
}

export function extractIssueRefs(
  body: string,
  branch = ""
): { strong: number[]; anyRefs: number[] } {
  const strong = new Set<number>();
  const text = body || "";
  for (const m of text.matchAll(STRONG_REF_RE)) strong.add(parseInt(m[1], 10));
  if (branch) {
    for (const m of branch.matchAll(BRANCH_NUM_RE)) strong.add(parseInt(m[1], 10));
  }
  const anyRefs = new Set<number>(strong);
  for (const m of text.matchAll(ANY_REF_RE)) anyRefs.add(parseInt(m[1], 10));
  return { strong: [...strong], anyRefs: [...anyRefs] };
}

export function isTestFile(path: string): boolean {
  return TEST_PATH_RE.test(path || "");
}

export function isSourceFile(path: string): boolean {
  if (!path || isTestFile(path)) return false;
  const idx = path.lastIndexOf(".");
  if (idx < 0) return false;
  return CODE_EXTS.has("." + path.slice(idx + 1).toLowerCase());
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function normalizePr(
  prJson: any,
  filesJson: any[] | null,
  commitsJson: any[] | null
): NormalizedPr {
  const files: PrFile[] = (filesJson || []).map((f) => ({
    filename: f?.filename || "",
    additions: f?.additions || 0,
    deletions: f?.deletions || 0,
  }));
  const commits: string[] = (commitsJson || []).map((c) => {
    const msg = ((c?.commit || {}).message || "").trim();
    return msg ? msg.split("\n")[0] : "";
  });
  const body: string = prJson?.body || "";
  const branch: string = (prJson?.head || {}).ref || "";
  const { strong, anyRefs } = extractIssueRefs(body, branch);
  return {
    number: prJson?.number,
    title: prJson?.title || "",
    body,
    labels: (prJson?.labels || []).map((l: any) => l?.name || ""),
    author: (prJson?.user || {}).login || "",
    author_association: prJson?.author_association || "",
    additions: prJson?.additions || 0,
    deletions: prJson?.deletions || 0,
    changed_files: prJson?.changed_files ?? files.length,
    draft: Boolean(prJson?.draft),
    branch,
    files,
    commits,
    strong_refs: strong,
    any_refs: anyRefs,
    html_url: prJson?.html_url || "",
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function changedLines(pr: NormalizedPr): number {
  const files = pr.files || [];
  if (files.length) return files.reduce((s, f) => s + f.additions + f.deletions, 0);
  return (pr.additions || 0) + (pr.deletions || 0);
}

// ---------------------------------------------------------------------------
// Slop scoring — every signal returns [points, evidence] or [0, null].
// ---------------------------------------------------------------------------

type SignalFn = (pr: NormalizedPr, weight: number) => [number, string | null];

const _sigHugeDiffThinDescription: SignalFn = (pr, weight) => {
  const lines = changedLines(pr);
  const words = (pr.body || "").split(/\s+/).filter(Boolean).length;
  if (lines >= 800 && words < 60)
    return [weight, `${lines} changed lines vs only ${words} words of description`];
  if (lines >= 400 && words < 40)
    return [pyRound(weight * 0.6), `${lines} changed lines vs only ${words} words of description`];
  if (lines >= 200 && words < 25)
    return [pyRound(weight * 0.3), `${lines} changed lines vs only ${words} words of description`];
  return [0, null];
};

const _sigNoTests: SignalFn = (pr, weight) => {
  const files = pr.files || [];
  const src = files.filter((f) => isSourceFile(f.filename));
  const tests = files.filter((f) => isTestFile(f.filename));
  if (src.length && !tests.length) {
    if (src.length >= 3)
      return [weight, `${src.length} source files changed, 0 test files`];
    return [pyRound(weight * 0.6), `${src.length} source file(s) changed, 0 test files`];
  }
  return [0, null];
};

const _sigGenericDescription: SignalFn = (pr, weight) => {
  const body = (pr.body || "").toLowerCase();
  const hits = GENERIC_PHRASES.filter((p) => body.includes(p));
  if (hits.length >= 3)
    return [weight, "boilerplate phrases: " + hits.slice(0, 4).map((h) => `"${h}"`).join(", ")];
  if (hits.length === 2)
    return [pyRound(weight * 0.65), "boilerplate phrases: " + hits.map((h) => `"${h}"`).join(", ")];
  if (hits.length === 1)
    return [pyRound(weight * 0.35), `boilerplate phrase: "${hits[0]}"`];
  return [0, null];
};

const _sigFirstTimeHugePr: SignalFn = (pr, weight) => {
  const assoc = (pr.author_association || "").toUpperCase();
  if (!["FIRST_TIME_CONTRIBUTOR", "NONE", "FIRST_TIMER"].includes(assoc)) return [0, null];
  const lines = changedLines(pr);
  if (lines >= 500) return [weight, `first-time contributor with a ${lines}-line PR`];
  if (lines >= 300)
    return [pyRound(weight * 0.55), `first-time contributor with a ${lines}-line PR`];
  return [0, null];
};

const _sigGenericCommits: SignalFn = (pr, weight) => {
  const commits = pr.commits || [];
  if (!commits.length) return [0, null];
  const generic = commits.filter(
    (c) => c.trim().length <= 3 || GENERIC_COMMIT_RE.test(c.trim())
  );
  if (generic.length === commits.length)
    return [weight, `all ${commits.length} commit message(s) are generic (e.g. "${commits[0]}")`];
  if (generic.length * 2 > commits.length)
    return [pyRound(weight * 0.6), `${generic.length} of ${commits.length} commit messages are generic`];
  return [0, null];
};

const _sigNoLinkedIssue: SignalFn = (pr, weight) => {
  if (pr.any_refs && pr.any_refs.length) return [0, null];
  return [weight, "no issue referenced anywhere in the PR body or branch name"];
};

const _sigNoVerificationSection: SignalFn = (pr, weight) => {
  const body = (pr.body || "").toLowerCase();
  if (VERIFY_KEYWORDS.some((k) => body.includes(k))) return [0, null];
  return [weight, "no testing / how-to-verify information in the PR body"];
};

const SIGNAL_FUNCS: Record<string, SignalFn> = {
  huge_diff_thin_description: _sigHugeDiffThinDescription,
  no_tests: _sigNoTests,
  generic_description: _sigGenericDescription,
  first_time_huge_pr: _sigFirstTimeHugePr,
  generic_commits: _sigGenericCommits,
  no_linked_issue: _sigNoLinkedIssue,
  no_verification_section: _sigNoVerificationSection,
};

export function scoreBand(score: number, config: MergeGateConfig): string {
  let warn = config.thresholds?.warn;
  if (warn === undefined || warn === null) warn = 35;
  if (score >= 60) return "high";
  if (score >= warn) return "medium";
  return "low";
}

export interface AiDisclosureStatus {
  required: boolean;
  present: boolean;
  ok: boolean;
  how: string;
  label: string;
}

export function aiDisclosureStatus(
  pr: NormalizedPr,
  config: MergeGateConfig
): AiDisclosureStatus {
  const aiCfg = config.ai_disclosure || { required: false, label: "ai-generated" };
  const required = Boolean(aiCfg.required);
  const label = aiCfg.label || "ai-generated";
  let present = false;
  let how = "";
  if ((pr.labels || []).includes(label)) {
    present = true;
    how = `label \`${label}\``;
  } else {
    const body = pr.body || "";
    for (const pat of AI_DISCLOSURE_PATTERNS) {
      if (pat.test(body)) {
        present = true;
        how = "disclosure text in PR body";
        break;
      }
    }
  }
  return { required, present, ok: present || !required, how, label };
}

export interface SignalResult {
  name: string;
  points: number;
  max: number;
  evidence: string | null;
  disabled: boolean;
}

export interface ScoreResult {
  number: number;
  title: string;
  author: string;
  score: number;
  band: string;
  signals: SignalResult[];
  ai_disclosure: AiDisclosureStatus;
  duplicates?: DuplicatePair[];
}

export function scorePr(pr: NormalizedPr, config: MergeGateConfig): ScoreResult {
  const disabled = new Set(config.disabled_signals || []);
  const weights: Record<string, number> = { ...SIGNAL_WEIGHTS };
  for (const [k, v] of Object.entries(config.weights || {})) {
    if (k in weights && typeof v === "number") weights[k] = v;
  }
  const signals: SignalResult[] = [];
  let total = 0;
  for (const [name, func] of Object.entries(SIGNAL_FUNCS)) {
    const maxPts = weights[name];
    if (disabled.has(name)) {
      signals.push({ name, points: 0, max: maxPts, evidence: null, disabled: true });
      continue;
    }
    const [pts, ev] = func(pr, maxPts);
    total += pts;
    signals.push({ name, points: pts, max: maxPts, evidence: ev, disabled: false });
  }
  total = Math.max(0, Math.min(100, total));
  return {
    number: pr.number,
    title: pr.title,
    author: pr.author,
    score: total,
    band: scoreBand(total, config),
    signals,
    ai_disclosure: aiDisclosureStatus(pr, config),
  };
}

// ---------------------------------------------------------------------------
// Duplicate / competing-PR detection
// ---------------------------------------------------------------------------

function titleTokens(title: string): Set<string> {
  const words = (title || "").toLowerCase().match(/[a-z0-9]+/g) || [];
  const stop = new Set([
    "the", "a", "an", "for", "to", "of", "in", "on", "and", "or",
    "pr", "pull", "request", "add", "adds", "fix", "fixes",
  ]);
  return new Set(words.filter((w) => !stop.has(w) && w.length > 1));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0.0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function pct(x: number): string {
  return `${pyRound(x * 100)}%`;
}

export interface DuplicatePair {
  prs: number[];
  same_issues: number[];
  file_overlap: number;
  title_similarity: number;
  reasons: string[];
}

export function findDuplicates(prs: NormalizedPr[]): DuplicatePair[] {
  const pairs: DuplicatePair[] = [];
  const norm = prs.map((pr) => ({
    pr,
    files: new Set((pr.files || []).map((f) => f.filename)),
    titles: titleTokens(pr.title),
    strong: new Set(pr.strong_refs || []),
  }));
  for (let i = 0; i < norm.length; i++) {
    for (let j = i + 1; j < norm.length; j++) {
      const a = norm[i];
      const b = norm[j];
      const sameIssue = [...a.strong].filter((n) => b.strong.has(n));
      const fileSim = jaccard(a.files, b.files);
      const titleSim = jaccard(a.titles, b.titles);
      const reasons: string[] = [];
      let flagged = false;
      if (sameIssue.length && (fileSim >= 0.15 || titleSim >= 0.25)) {
        flagged = true;
        reasons.push(
          "both claim the same issue: " +
            sameIssue.sort((x, y) => x - y).map((n) => `#${n}`).join(", ")
        );
      }
      if (fileSim >= 0.6 && titleSim >= 0.4) {
        flagged = true;
        reasons.push("near-identical change set and title");
      }
      if (fileSim >= 0.15) reasons.push(`changed-file overlap ${pct(fileSim)}`);
      if (titleSim >= 0.25) reasons.push(`title similarity ${pct(titleSim)}`);
      if (flagged) {
        pairs.push({
          prs: [a.pr.number, b.pr.number].sort((x, y) => x - y),
          same_issues: sameIssue.sort((x, y) => x - y),
          file_overlap: Math.round(fileSim * 1000) / 1000,
          title_similarity: Math.round(titleSim * 1000) / 1000,
          reasons,
        });
      }
    }
  }
  return pairs;
}

export function duplicatesFor(pairs: DuplicatePair[], number: number): DuplicatePair[] {
  return pairs.filter((p) => p.prs.includes(number));
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export const BAND_EMOJI: Record<string, string> = {
  high: "🔴",
  medium: "🟡",
  low: "🟢",
};
export const COMMENT_MARKER = "<!-- mergegate -->";

export function renderComment(
  result: ScoreResult,
  dupPairs: DuplicatePair[],
  config: MergeGateConfig
): string {
  const lines: string[] = [COMMENT_MARKER, "## 🚦 MergeGate triage", ""];
  lines.push(
    `**Slop score: ${result.score}/100** ${BAND_EMOJI[result.band] || ""} (${result.band})`
  );
  lines.push("");
  lines.push("| Signal | Points | Evidence |");
  lines.push("|---|---|---|");
  for (const s of result.signals) {
    if (s.disabled) lines.push(`| ${s.name} | — | disabled in config |`);
    else if (s.points) lines.push(`| ${s.name} | ${s.points}/${s.max} | ${s.evidence} |`);
    else lines.push(`| ${s.name} | 0/${s.max} | — |`);
  }
  lines.push("");
  const ai = result.ai_disclosure;
  if (ai.required) {
    if (ai.present) lines.push(`✅ **AI disclosure:** present (${ai.how})`);
    else
      lines.push(
        `⚠️ **AI disclosure:** REQUIRED by this repo's policy but missing — add the disclosure section to the PR body or the \`${ai.label}\` label.`
      );
    lines.push("");
  }
  if (dupPairs.length) {
    lines.push("⚠️ **Possible duplicate / competing PRs:**");
    for (const p of dupPairs) {
      const other = p.prs.filter((n) => n !== result.number);
      lines.push(`- #${other[0]} — ` + p.reasons.join("; "));
    }
    lines.push("");
  }
  lines.push(
    "<sub>Generated by [MergeGate](https://github.com/loophalt/mergegate) " +
      "— free, open-source PR triage. Every point above comes from a named, " +
      "weighted signal; see the repo's scoring table.</sub>"
  );
  return lines.join("\n");
}

export function suggestedLabels(result: ScoreResult, dupPairs: DuplicatePair[]): string[] {
  const labels: string[] = [];
  if (result.band === "high") labels.push("mergegate:slop-high");
  const sig: Record<string, SignalResult> = {};
  for (const s of result.signals) sig[s.name] = s;
  if (sig["no_tests"]?.points) labels.push("mergegate:needs-tests");
  if (dupPairs.length) labels.push("mergegate:duplicate-suspect");
  const ai = result.ai_disclosure;
  if (ai.required && !ai.present) labels.push("mergegate:needs-ai-disclosure");
  return labels;
}

export function checkConclusion(
  result: ScoreResult,
  config: MergeGateConfig
): "success" | "neutral" | "failure" {
  const fail = config.thresholds?.fail;
  let warn = config.thresholds?.warn;
  if (warn === undefined || warn === null) warn = 35;
  if (fail !== null && fail !== undefined && result.score >= fail) return "failure";
  const ai = result.ai_disclosure;
  if (ai.required && !ai.present && fail !== null && fail !== undefined) return "failure";
  if (result.score >= warn) return "neutral";
  return "success";
}
