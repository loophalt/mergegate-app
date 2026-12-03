/**
 * Demo seed data — the REAL MergeGate dogfood run against loophalt/loophalt
 * (2026-12-03, MergeGate 0.1.0, default config, read-only analysis).
 * Source: mergegate repo, dogfood-report.md. Rows are stored with
 * source='demo' and labelled as demo data everywhere they are shown.
 */

export interface DemoAnalysis {
  pr_number: number;
  title: string;
  author: string;
  score: number;
  firedSignal: string | null; // the one signal that fired, if any
  duplicates: { other: number; reasons: string[] }[];
}

const NO_VERIFY = "no testing / how-to-verify information in the PR body";

export const DEMO_REPO = "loophalt/loophalt";

export const DEMO_ANALYSES: DemoAnalysis[] = [
  { pr_number: 409, title: "Port SSTI001 to Ruby — ERB.new and render inline: with user input (fixes #382)", author: "caliphajaleeb", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 403, title: "feat: scan .env files with SEC001-SEC005 (#147)", author: "taniajackline1", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 401, title: "Fix #156: port DESER001 to Go (gob.Decode / yaml.Unmarshal)", author: "gagerdas3", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 329, title: "Port PATH001 to Ruby — File.read/open, IO.read, send_file (fixes #206)", author: "caliphajaleeb", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 314, title: "Port EXC001 to Ruby: empty rescue clauses and rescue nil (fixes #307)", author: "jeetsghosh09", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 312, title: "Port SEC001–SEC005 to Ruby: hardcoded secrets in .rb files (fixes #281)", author: "jeetsghosh09", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 256, title: "Add C# support — detection, taint sources, and core sink rules (fixes #43)", author: "naaanajaa", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 180, title: "[Language]: add Java support — detection, taint sources, and core sink rules", author: "neila31", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 179, title: "feat: port CSRF001 to PHP (fixes #165)", author: "taniajackline1", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 129, title: "DOS001: flag Go HTTP servers with no timeouts (Slowloris) (fixes #93)", author: "EJacob8", score: 10, firedSignal: NO_VERIFY, duplicates: [] },
  { pr_number: 433, title: "EVAL009: PHP create_function() with user-controlled code (fixes #371)", author: "gabrialhooks2", score: 0, firedSignal: null, duplicates: [
    { other: 428, reasons: ["near-identical change set and title", "changed-file overlap 100%", "title similarity 100%"] },
    { other: 410, reasons: ["near-identical change set and title", "changed-file overlap 90%", "title similarity 82%"] },
  ] },
  { pr_number: 432, title: "Add positive fixtures for the rules that never fired (fixes #372)", author: "alivianeil", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 428, title: "EVAL009: PHP create_function() with user-controlled code (fixes #371)", author: "gabrialhooks2", score: 0, firedSignal: null, duplicates: [
    { other: 433, reasons: ["near-identical change set and title", "changed-file overlap 100%", "title similarity 100%"] },
    { other: 410, reasons: ["both claim the same issue: #371", "near-identical change set and title", "changed-file overlap 90%", "title similarity 82%"] },
  ] },
  { pr_number: 415, title: "Regenerate REFERENCE.md rule table and pin it in selftest (fixes #376)", author: "raviyogitan", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 410, title: "New rule EVAL009: PHP create_function() with user-controlled code (fixes #371)", author: "naaanajaa", score: 0, firedSignal: null, duplicates: [
    { other: 433, reasons: ["near-identical change set and title", "changed-file overlap 90%", "title similarity 82%"] },
    { other: 428, reasons: ["both claim the same issue: #371", "near-identical change set and title", "changed-file overlap 90%", "title similarity 82%"] },
  ] },
  { pr_number: 408, title: "docs: drop false C# support claim; fix skill rule count 90 -> 102 (fixes #386)", author: "razamiss00", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 402, title: "SEC001–SEC005: port to Ruby (fixes #281)", author: "gabrialhooks2", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 345, title: "[Performance] Precompile rule pattern tables at module load (fixes #147)", author: "abbasali014311", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 344, title: "[Internals]: split the single file into a package without behaviour change", author: "neila31", score: 0, firedSignal: null, duplicates: [
    { other: 266, reasons: ["both claim the same issue: #30", "changed-file overlap 16%"] },
  ] },
  { pr_number: 341, title: "Port LDAP001 to Go — flag Sprintf-built filters in NewSearchRequest (fixes #158)", author: "brooklynstebler3", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 339, title: "CMD003: silence tainted-arg variant for allowlist-validated Go args (fixes #385)", author: "deliamartin1", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 336, title: "Port COOKIE001 to Ruby — Rails cookies without HttpOnly / Secure (fixes #381)", author: "EJacob8", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 330, title: "Port DBG001 to Go: flag expvar debug endpoints", author: "collagearizona3", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 323, title: "test: pin the rule x language fixture matrix in selftest (#99)", author: "taniajackline1", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 316, title: "[Rule]: port JWT001 to Go — ParseUnverified / nil key function (Fixes #301)", author: "yoursraza", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 277, title: "Skip Ruby heredoc bodies when tracking taint", author: "jay23606", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 267, title: "Port PATH002 to Ruby: flag tainted input joined into a file path (fixes #202)", author: "ANeil9", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 266, title: "Ignore commented-out code and Python docstrings when scanning (Fixes #30)", author: "gabrielbrooks0", score: 0, firedSignal: null, duplicates: [
    { other: 344, reasons: ["both claim the same issue: #30", "changed-file overlap 16%"] },
  ] },
  { pr_number: 255, title: "Port CRLF001 to Go — flag Header().Set/Add with tainted values", author: "anikaakiyani", score: 0, firedSignal: null, duplicates: [] },
  { pr_number: 125, title: "COOKIE001: port to Go — http.Cookie / http.SetCookie without HttpOnly", author: "raviyogitan", score: 0, firedSignal: null, duplicates: [] },
];
