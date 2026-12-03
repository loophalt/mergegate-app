import SiteNav, { SiteFooter } from "@/components/SiteNav";
import SlopDemo from "@/components/SlopDemo";
import { getSessionUser } from "@/lib/session";
import { oauthConfigured } from "@/lib/github";

export const dynamic = "force-dynamic";

const APP_SLUG = process.env.NEXT_PUBLIC_GITHUB_APP_SLUG || "mergegate";
const INSTALL_URL = `https://github.com/apps/${APP_SLUG}/installations/new`;

const INSTALL_YAML = `name: MergeGate
on:
  pull_request:
    types: [opened, synchronize, reopened]
permissions:
  contents: read
  pull-requests: write
  issues: write
  checks: write
jobs:
  triage:
    runs-on: ubuntu-latest
    steps:
      - uses: loophalt/mergegate@v0.1.0`;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  const user = await getSessionUser();
  const params = await searchParams;
  const oauthReady = oauthConfigured();

  return (
    <>
      <SiteNav user={user} />

      <header className="hero">
        <div className="wrap hero-in">
          <div className="badge">
            <span className="dot" />
            FREE &amp; OPEN SOURCE — MIT
          </div>
          <h1>
            Stop drowning in <span className="grad">AI slop PRs.</span>
          </h1>
          <p className="sub">
            MergeGate scores every incoming pull request for slop, catches duplicate and
            competing PRs, and enforces your AI policy — before a maintainer spends a minute
            on it. Install the GitHub App and control everything from this website.
            No config files, no YAML archaeology.
          </p>
          {params.auth === "setup-pending" || !oauthReady ? (
            <div className="notice">
              <b>GitHub login setup pending:</b> the OAuth app credentials are not configured
              on this deployment yet, so &ldquo;Login with GitHub&rdquo; is not live. The
              dashboard below is open in demo mode in the meantime — nothing is faked.
            </div>
          ) : null}
          <div className="hero-ctas">
            <a className="btn btn-primary" href={INSTALL_URL} style={{ fontSize: "16.5px", padding: "14px 28px" }}>
              Install on GitHub
            </a>
            <a className="btn btn-ghost" href="/dashboard" style={{ fontSize: "16.5px", padding: "14px 28px" }}>
              Open dashboard
            </a>
          </div>
          <div className="hero-stats">
            <div className="hstat"><b>7 signals</b><span>NAMED + WEIGHTED</span></div>
            <div className="hstat"><b>0–100</b><span>EXPLAINABLE SCORE</span></div>
            <div className="hstat"><b>Web-first</b><span>SETTINGS IN DASHBOARD</span></div>
            <div className="hstat"><b>$0</b><span>FREE FOREVER</span></div>
          </div>
          <div className="code-card">
            <div className="code-head">
              <span className="tdot" style={{ background: "#f26d6d" }} />
              <span className="tdot" style={{ background: "#f5b83d" }} />
              <span className="tdot" style={{ background: "#10b981" }} />
              <span className="fname">.github/workflows/mergegate.yml — the Action alternative</span>
            </div>
            <pre>{INSTALL_YAML}</pre>
          </div>
          <p className="code-note">
            Prefer zero servers? The Action above runs the same engine in your own CI.
            The hosted app on this page reads its settings from your dashboard instead.
          </p>
        </div>
      </header>

      <section className="section" id="demo" style={{ paddingTop: 20 }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Live demo</div>
            <h2>Try the <span className="grad">gate</span></h2>
            <p>
              Paste a PR description, drag the diff size, and watch the score move. This is
              the real engine — the same seven signals that run on every PR the app sees.
            </p>
          </div>
          <SlopDemo />
        </div>
      </section>

      <section className="section" id="features" style={{ background: "var(--bg2)", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Features</div>
            <h2>Triage, <span className="grad">handled</span></h2>
            <p>Four jobs that eat maintainer time, automated — and tuned from a web dashboard, not a config file buried in the repo.</p>
          </div>
          <div className="grid4">
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4.5 13.5H11L9.5 22 19 9.5h-6.5Z" /></svg></div>
              <h3>Slop scoring</h3>
              <p>Every PR gets a 0–100 score from <b>7 named, weighted signals</b> — huge diffs with thin descriptions, missing tests, boilerplate text, generic commits. Every point is explained in the PR comment. No LLM, no vibes.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="12" height="15" rx="2" /><path d="M8 19h11a2 2 0 0 0 2-2V7" /></svg></div>
              <h3>Duplicate detection</h3>
              <p>Maintainers don&rsquo;t just get slop — they get the <i>same</i> PR three times. MergeGate compares open PRs and flags pairs that claim the <b>same issue</b> with significant <b>file overlap</b> or <b>title similarity</b>, with the evidence attached.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 5 5.8v5.4c0 4.5 3 7.6 7 9.3 4-1.7 7-4.8 7-9.3V5.8Z" /><path d="m9 11.6 2.2 2.2 4-4.2" /></svg></div>
              <h3>AI-policy enforcement</h3>
              <p>Require AI disclosure once — in the <b>dashboard</b>. A PR passes with a disclosure section, a checked AI checkbox, or the <code>ai-generated</code> label — otherwise it&rsquo;s flagged and labelled automatically.</p>
            </div>
            <div className="fcard">
              <div className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7 5 5-5 5" /><path d="M12 19h7" /><rect x="2.5" y="3.5" width="19" height="17" rx="2.5" opacity=".55" /></svg></div>
              <h3>Dashboard control</h3>
              <p>Thresholds, labels, duplicate detection and AI policy are <b>settings on this website</b>, applied the moment you save them. Prefer self-hosting? The same engine ships as a GitHub Action + CLI.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="scoring">
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Scoring</div>
            <h2>Every point, <span className="grad">explained</span></h2>
            <p>The seven signals sum to exactly 100, so the score reads as a percentage. Bands: <b>60+</b> is high, <b>35+</b> (configurable per repo, from the dashboard) is medium, below that is low.</p>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Signal</th><th>Fires when</th><th style={{ textAlign: "right" }}>Weight</th></tr></thead>
              <tbody>
                <tr><td className="sig">huge_diff_thin_description</td><td>Diff size dwarfs the description — ≥800 lines vs &lt;60 words at full weight, with scaled tiers below that</td><td className="wt">20</td></tr>
                <tr><td className="sig">no_tests</td><td>Source files changed but zero test files (full weight at ≥3 source files)</td><td className="wt">20</td></tr>
                <tr><td className="sig">generic_description</td><td>PR body is boilerplate — &ldquo;This PR introduces…&rdquo;, &ldquo;comprehensive solution&rdquo;, &ldquo;seamless integration&rdquo;, &ldquo;happy to make any changes&rdquo; (scaled by phrase count)</td><td className="wt">15</td></tr>
                <tr><td className="sig">first_time_huge_pr</td><td>First-time contributor opens a ≥500-line PR (scaled tier at ≥300 lines)</td><td className="wt">15</td></tr>
                <tr><td className="sig">generic_commits</td><td>Commit messages are &ldquo;update&rdquo;, &ldquo;fix&rdquo;, &ldquo;changes&rdquo;, &ldquo;wip&rdquo;… (all generic = full weight; majority = partial)</td><td className="wt">10</td></tr>
                <tr><td className="sig">no_linked_issue</td><td>No issue referenced in the body or the branch name</td><td className="wt">10</td></tr>
                <tr><td className="sig">no_verification_section</td><td>Body says nothing about testing or how to verify the change</td><td className="wt">10</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section style={{ padding: "0 0 96px" }}>
        <div className="wrap">
          <div className="proof">
            <div>
              <div className="eyebrow">Dogfooded on a real queue</div>
              <h3>MergeGate&rsquo;s first run was on Loophalt&rsquo;s own PR queue.</h3>
              <p>It caught the full competing <b>EVAL009</b> set: PRs <b>#410, #428 and #433</b> — three separate implementations all chasing the same issue <b>#371</b>, with <b>90–100% file overlap</b> between them. Exactly the pile-up that eats maintainer hours. <a href="/dashboard">See those results in the dashboard →</a></p>
            </div>
            <div style={{ display: "flex", gap: "34px", flexWrap: "wrap" }}>
              <div className="pstat"><b>3 PRs</b><span>ONE ISSUE — #371</span></div>
              <div className="pstat"><b>90–100%</b><span>FILE OVERLAP</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="compare" style={{ background: "var(--bg2)", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", paddingTop: "80px" }}>
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">Compare</div>
            <h2>MergeGate vs <span className="grad">CodeRabbit</span></h2>
            <p>Different jobs, honestly stated. CodeRabbit is an AI <i>reviewer</i> — it reads your code and comments on it, and sells triage as part of a paid SaaS. MergeGate is the free <i>gate before review</i>. Plenty of projects will run both: MergeGate decides what deserves attention; a reviewer — human or AI — does the reviewing.</p>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th></th><th>MergeGate</th><th>CodeRabbit</th></tr></thead>
              <tbody>
                <tr><td className="feat">Price</td><td><span className="yes">Free — MIT open source</span></td><td>Paid SaaS (free tier for open source)</td></tr>
                <tr><td className="feat">Core job</td><td><span className="yes">Triage</span> — what deserves review at all</td><td>AI code review, line-by-line comments</td></tr>
                <tr><td className="feat">Slop detection</td><td><span className="yes">Yes</span> — 7 deterministic, explainable signals</td><td>Yes — AI-based, part of the paid platform</td></tr>
                <tr><td className="feat">Duplicate / competing-PR detection</td><td><span className="yes">Yes</span> — flagged in the PR, with overlap evidence</td><td>Surfaced on its SaaS triage board</td></tr>
                <tr><td className="feat">AI-policy enforcement</td><td><span className="yes">Yes</span> — set from the web dashboard</td><td><span className="no">No</span></td></tr>
                <tr><td className="feat">Where it runs</td><td><span className="yes">Hosted app (this site) or your own Actions runner</span></td><td>Hosted SaaS</td></tr>
                <tr><td className="feat">Settings live in</td><td><span className="yes">A web dashboard</span> — change them any time</td><td>Its SaaS settings UI</td></tr>
                <tr><td className="feat">Source code</td><td><span className="yes">Fully open</span> — engine and this app</td><td>Proprietary</td></tr>
                <tr><td className="feat">Line-by-line code review</td><td><span className="no">No — by design</span></td><td><span className="yes">Yes</span> — its core strength</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="wrap">
          <div className="section-head">
            <div className="eyebrow">FAQ</div>
            <h2>Questions, <span className="grad">answered</span></h2>
          </div>
          <div className="faq">
            <details open>
              <summary>Is it really free?<span className="plus">+</span></summary>
              <p>Yes. MergeGate is MIT-licensed open source — the engine, the GitHub Action and this web app. There is no paid tier and no telemetry.</p>
            </details>
            <details>
              <summary>How does the hosted app work?<span className="plus">+</span></summary>
              <p>Install the MergeGate GitHub App on your repos. Every opened or updated PR is analysed by this service and gets a summary comment, labels and a MergeGate check run. Thresholds and policies are controlled from your dashboard here — no config file in the repo. Prefer self-hosting? The Action + CLI run the identical engine inside your own CI.</p>
            </details>
            <details>
              <summary>Which platforms does it support?<span className="plus">+</span></summary>
              <p>GitHub today — as a GitHub App (this site), as a Marketplace-style Action (<code>uses: loophalt/mergegate@v0.1.0</code>), and as a CLI that talks to the GitHub API for read-only analysis of any repo you can access.</p>
            </details>
            <details>
              <summary>Can it actually block merges?<span className="plus">+</span></summary>
              <p>Yes. Set a fail threshold in the dashboard and the <b>MergeGate</b> status check returns failure for high-slop PRs (or for a missing required AI disclosure). Mark that check as required in your branch protection and those PRs can&rsquo;t merge until a human overrides it.</p>
            </details>
            <details>
              <summary>How is this different from CodeRabbit?<span className="plus">+</span></summary>
              <p>CodeRabbit reviews code that has already reached a reviewer — and charges for the platform, triage included. MergeGate sits one step earlier: it decides which PRs deserve a reviewer at all, flags duplicates, and enforces your AI policy — free, deterministic, and small enough to audit in one sitting. They complement each other; many projects will run both.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="wrap">
          <h2>Your review queue,<br /><span style={{ background: "linear-gradient(92deg,var(--accent),var(--accent2))", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>with a gate on it.</span></h2>
          <p>Install the app, set your thresholds from the dashboard, and give your maintainers their evenings back.</p>
          <div className="hero-ctas" style={{ marginBottom: 0 }}>
            <a className="btn btn-primary" href={INSTALL_URL} style={{ fontSize: "16.5px", padding: "14px 28px" }}>Install on GitHub</a>
            <a className="btn btn-ghost" href="/dashboard" style={{ fontSize: "16.5px", padding: "14px 28px" }}>Open dashboard</a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
