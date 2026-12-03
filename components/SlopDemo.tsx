"use client";

/**
 * Interactive slop-score demo — runs the REAL MergeGate engine
 * (lib/mergegate.ts, the same code the webhook uses) in the browser on a
 * synthetic PR built from the controls.
 */
import { useMemo, useState } from "react";
import {
  DEFAULT_CONFIG,
  normalizePr,
  scorePr,
  type NormalizedPr,
} from "@/lib/mergegate";

const DEFAULT_BODY = `This PR introduces a comprehensive solution that seamlessly integrates a robust solution for the caching layer.

Furthermore, this pull request aims to leverage the power of memoization across the codebase. Happy to make any changes — please let me know if you need anything else!`;

const CIRC = 477.5;

export default function SlopDemo() {
  const [body, setBody] = useState(DEFAULT_BODY);
  const [lines, setLines] = useState(1200);
  const [hasTests, setHasTests] = useState(false);
  const [hasIssue, setHasIssue] = useState(false);
  const [firstTime, setFirstTime] = useState(true);

  const result = useMemo(() => {
    const files = [
      { filename: "src/cache/store.ts", additions: Math.round(lines * 0.6), deletions: 0 },
      { filename: "src/cache/index.ts", additions: Math.round(lines * 0.3), deletions: 0 },
      { filename: "src/api/handler.ts", additions: Math.round(lines * 0.1), deletions: 0 },
    ];
    if (hasTests) {
      files.push({ filename: "tests/cache.test.ts", additions: 40, deletions: 0 });
    }
    const pr: NormalizedPr = normalizePr(
      {
        number: 1,
        title: "Add caching layer",
        body: hasIssue ? body + "\n\nFixes #42" : body,
        labels: [],
        user: { login: "demo-author" },
        author_association: firstTime ? "FIRST_TIME_CONTRIBUTOR" : "CONTRIBUTOR",
        head: { ref: "feature/caching" },
      },
      files,
      [{ commit: { message: "update" } }, { commit: { message: "fix" } }]
    );
    return scorePr(pr, DEFAULT_CONFIG);
  }, [body, lines, hasTests, hasIssue, firstTime]);

  const fired = result.signals.filter((s) => s.points > 0);
  const bandClass =
    result.band === "high" ? "band high" : result.band === "medium" ? "band med" : "band low";
  const bandLabel =
    result.band === "high"
      ? "HIGH — LIKELY SLOP"
      : result.band === "medium"
        ? "MEDIUM — REVIEW WITH CARE"
        : "LOW — LOOKS LEGIT";
  const color =
    result.band === "high" ? "#f26d6d" : result.band === "medium" ? "#f5b83d" : "#10b981";

  return (
    <div className="demo-shell">
      <div>
        <label className="flabel" htmlFor="prBody">Pull request description</label>
        <textarea
          id="prBody"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          spellCheck={false}
        />
        <div className="ctl-row">
          <div className="ctl">
            <label className="flabel">
              Diff size — <span className="val">{lines} changed lines</span>
            </label>
            <input
              type="range"
              min={20}
              max={2000}
              step={10}
              value={lines}
              onChange={(e) => setLines(parseInt(e.target.value, 10))}
            />
          </div>
          <div className="ctl">
            <label className="flabel">The diff…</label>
            <div className="checks">
              <label className="chk">
                <input type="checkbox" checked={hasTests} onChange={(e) => setHasTests(e.target.checked)} />
                includes test files
              </label>
              <label className="chk">
                <input type="checkbox" checked={hasIssue} onChange={(e) => setHasIssue(e.target.checked)} />
                links an issue (Fixes #42)
              </label>
              <label className="chk">
                <input type="checkbox" checked={firstTime} onChange={(e) => setFirstTime(e.target.checked)} />
                author is a first-time contributor
              </label>
            </div>
          </div>
        </div>
        <p className="demo-note">
          This demo runs the actual MergeGate engine in your browser — the same scoring code
          the GitHub App and Action use. Commit messages in this demo are fixed to
          &ldquo;update&rdquo; / &ldquo;fix&rdquo;, so generic_commits fires too.
        </p>
      </div>
      <div className="score-side">
        <div className="dial">
          <svg width="172" height="172" viewBox="0 0 172 172">
            <circle className="track" cx="86" cy="86" r="76" fill="none" strokeWidth="11" />
            <circle
              className="prog"
              cx="86"
              cy="86"
              r="76"
              fill="none"
              strokeWidth="11"
              stroke={color}
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - result.score / 100)}
            />
          </svg>
          <div className="dial-num">
            <b>{result.score}</b>
            <span>SLOP SCORE</span>
          </div>
        </div>
        <div className={bandClass}>{bandLabel}</div>
        <div className="fired">
          <h4>Signals fired</h4>
          <ul>
            {fired.length === 0 ? (
              <li className="none">
                <span className="pts">+0</span>
                <span>No signals fired — this PR respects the maintainer&rsquo;s time.</span>
              </li>
            ) : (
              fired.map((f) => (
                <li key={f.name}>
                  <span>
                    <span style={{ fontFamily: "var(--mono)", fontSize: "12.5px", color: "var(--text)" }}>
                      {f.name}
                    </span>
                    <br />
                    <span style={{ color: "var(--muted)", fontSize: "12.5px" }}>{f.evidence}</span>
                  </span>
                  <span className="pts">+{f.points}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
