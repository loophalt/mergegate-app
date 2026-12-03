import SiteNav, { SiteFooter } from "@/components/SiteNav";
import SettingsForm from "@/components/SettingsForm";
import { getSessionUser } from "@/lib/session";
import { oauthConfigured } from "@/lib/github";
import {
  getInstallations,
  getRecentAnalyses,
  getKnownRepos,
  getSettings,
  type AnalysisRow,
} from "@/lib/db";

export const dynamic = "force-dynamic";

function aiCell(a: AnalysisRow) {
  if (!a.ai_required) return <span style={{ color: "var(--muted2)" }}>not required</span>;
  if (a.ai_present) return <span className="chip ok">DISCLOSED</span>;
  return <span className="chip warn">MISSING</span>;
}

function dupCell(a: AnalysisRow) {
  if (!a.duplicate_suspect) return <span style={{ color: "var(--muted2)" }}>—</span>;
  let others: number[] = [];
  try {
    const pairs = JSON.parse(a.duplicates_json || "[]") as { prs: number[] }[];
    others = [...new Set(pairs.flatMap((p) => p.prs))].filter((n) => n !== a.pr_number);
  } catch { /* ignore */ }
  return (
    <span className="chip dup">
      DUPLICATE?{others.length ? ` ↔ ${others.map((n) => `#${n}`).join(", ")}` : ""}
    </span>
  );
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  const oauthReady = oauthConfigured();

  let installations: Awaited<ReturnType<typeof getInstallations>> = [];
  let analyses: AnalysisRow[] = [];
  let repos: string[] = [];
  let dbError: string | null = null;
  try {
    [installations, analyses, repos] = await Promise.all([
      getInstallations(),
      getRecentAnalyses(50),
      getKnownRepos(),
    ]);
  } catch (e) {
    dbError = e instanceof Error ? e.message : "database unavailable";
  }
  const settingsList = [];
  for (const repo of repos) {
    try {
      settingsList.push(await getSettings(repo));
    } catch { /* shown via dbError */ }
  }

  return (
    <>
      <SiteNav user={user} />
      <main className="dash">
        <div className="wrap">
          <div className="dash-head">
            <div>
              <h1>Dashboard</h1>
              <p>
                Installations, live PR analyses, and per-repo settings — the website is the
                control plane. The webhook engine reads these settings on every PR.
              </p>
            </div>
            {!oauthReady ? <span className="chip demo">DEMO MODE — GITHUB LOGIN SETUP PENDING</span> : null}
          </div>

          {dbError ? (
            <div className="notice" style={{ maxWidth: "none" }}>
              <b>Database error:</b> {dbError}
            </div>
          ) : null}

          <section className="dash-sec">
            <h2>Installations</h2>
            <p>Repos the MergeGate GitHub App is installed on, captured from installation webhooks.</p>
            {installations.length === 0 ? (
              <div className="empty">
                No installations recorded yet. Install the app on a repo and it will appear
                here the moment GitHub delivers the installation webhook.
              </div>
            ) : (
              <div className="inst-grid">
                {installations.map((inst) => (
                  <div className="inst-card" key={inst.id}>
                    <h3>
                      {inst.account_login || "unknown"}
                      {inst.demo ? <span className="chip demo">DEMO</span> : null}
                    </h3>
                    <div className="meta">
                      {inst.account_type || "Account"}
                      {inst.github_installation_id
                        ? ` · installation ${inst.github_installation_id}`
                        : " · demo installation"}
                      {` · since ${inst.created_at} UTC`}
                    </div>
                    {inst.repos.length ? (
                      <ul>
                        {inst.repos.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ color: "var(--muted)", fontSize: "14px" }}>No repos recorded.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="dash-sec">
            <h2>Recent PR analyses</h2>
            <p>
              Every PR MergeGate has scored. Demo rows are the real dogfood run on
              loophalt/loophalt (2026-12-03) and are labelled as such.
            </p>
            {analyses.length === 0 ? (
              <div className="empty">No analyses yet.</div>
            ) : (
              <div className="tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Repo / PR</th>
                      <th>Title</th>
                      <th>Score</th>
                      <th>Band</th>
                      <th>Duplicate</th>
                      <th>AI disclosure</th>
                      <th>Source</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analyses.map((a) => (
                      <tr key={a.id}>
                        <td className="sig">
                          {a.repo}
                          <span className="sub">#{a.pr_number} · @{a.author}</span>
                        </td>
                        <td className="title-cell">{a.title}</td>
                        <td><span className="score-num">{a.score}</span></td>
                        <td><span className={`chip ${a.band}`}>{a.band.toUpperCase()}</span></td>
                        <td>{dupCell(a)}</td>
                        <td>{aiCell(a)}</td>
                        <td>
                          {a.source === "demo" ? (
                            <span className="chip demo">DEMO</span>
                          ) : (
                            <span style={{ fontFamily: "var(--mono)", fontSize: "12.5px" }}>{a.source}</span>
                          )}
                        </td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: "12.5px", whiteSpace: "nowrap" }}>
                          {a.created_at} UTC
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="dash-sec">
            <h2>Repo settings</h2>
            <p>
              These values — not a config file — decide how the webhook engine scores,
              labels and gates PRs for each repo. Changes apply to the next PR event.
            </p>
            {settingsList.length === 0 ? (
              <div className="empty">
                No repos known yet. Settings appear here once an installation or an
                analysis exists for a repo.
              </div>
            ) : (
              settingsList.map((s) => <SettingsForm key={s.repo} initial={s} />)
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
