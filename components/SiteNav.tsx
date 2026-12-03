import type { SessionUser } from "@/lib/session";

export function Logo() {
  return (
    <a className="logo" href="/">
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v3" /><circle cx="12" cy="8.5" r="2.3" /><path d="M12 10.8V21" /><path d="M5 21h14" /><path d="M12 14.5 5.5 17M12 14.5l6.5 2.5" opacity=".55" />
      </svg>
      MergeGate
    </a>
  );
}

export default function SiteNav({ user }: { user: SessionUser | null }) {
  return (
    <nav className="site">
      <div className="wrap nav-in">
        <Logo />
        <div className="nav-links">
          <a href="/#features">Features</a>
          <a href="/#demo">Live demo</a>
          <a href="/#scoring">Scoring</a>
          <a href="/#compare">Compare</a>
          <a href="/#faq">FAQ</a>
        </div>
        <div className="nav-right">
          {user ? (
            <>
              <span className="user-chip">
                {user.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatar_url} alt="" />
                ) : null}
                {user.login}
              </span>
              <a className="btn btn-ghost btn-sm" href="/api/auth/logout">Log out</a>
            </>
          ) : (
            <a className="btn btn-ghost btn-sm" href="/login">Login with GitHub</a>
          )}
          <a className="btn btn-primary btn-sm" href="/dashboard">Open dashboard</a>
        </div>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div className="fam">
            <Logo />
            <p>
              Part of the <b style={{ color: "var(--text)" }}>Loophalt family</b> of free,
              open-source maintainer tools — built and dogfooded in the open by the loophalt org.
            </p>
          </div>
          <div className="foot-links">
            <div>
              <h5>Project</h5>
              <a href="https://github.com/loophalt/mergegate">MergeGate engine (Action + CLI)</a>
              <a href="https://github.com/loophalt/mergegate-app">This web app</a>
              <a href="https://github.com/loophalt/mergegate/blob/main/docs/CONFIG.md">Config reference</a>
              <a href="/dashboard">Dashboard</a>
            </div>
            <div>
              <h5>Loophalt family</h5>
              <a href="https://github.com/loophalt/loophalt">Loophalt — security scanner</a>
              <a href="https://frinjo.me/loophalt">frinjo.me/loophalt</a>
              <a href="https://github.com/loophalt">github.com/loophalt</a>
            </div>
          </div>
        </div>
        <div className="foot-base">
          <span>MergeGate — free, open-source PR triage. MIT licensed.</span>
          <span>Hosted app + GitHub Action · No tracking</span>
        </div>
      </div>
    </footer>
  );
}
