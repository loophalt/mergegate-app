# MergeGate — the web app

The hosted half of [MergeGate](https://github.com/loophalt/mergegate): a
CodeRabbit-style SaaS front end for the free, open-source PR-triage engine.
Maintainers control everything **from this website** — thresholds, labels,
duplicate detection and AI-disclosure policy are per-repo settings in the
dashboard, not config files in the repo.

**Live:** deployed on Vercel (see the repo's deployment status).
**Engine:** `lib/mergegate.ts` is a faithful TypeScript port of
`mergegate.py` — same 7 signals, same weights (20/20/15/15/10/10/10), same
duplicate detection and AI-disclosure rules.

## What works

- **Landing page** (`/`) — product site with an interactive slop-score demo
  that runs the real engine in the browser.
- **GitHub App webhooks** (`POST /api/webhook`) — installation events are
  recorded; `pull_request` events (opened / reopened / synchronize) are
  analysed with the repo's dashboard settings, stored, and — when the GitHub
  App credentials are configured — answered with the MergeGate summary
  comment, `mergegate:*` labels and a check run.
- **Dashboard** (`/dashboard`) — installations, recent PR analyses, and the
  per-repo settings forms that drive the webhook engine. Seeded with the
  real Loophalt dogfood results (labelled demo data) until live data exists.
- **GitHub OAuth login** — wired end to end; activates when
  `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` are set. Until
  then the login page shows an honest "setup pending" state.

## Stack

Next.js (App Router) + React + TypeScript, Turso (libSQL) storage,
deployed on Vercel. Zero paid services.

## Environment variables

| Variable | Purpose |
|---|---|
| `TURSO_DATABASE_URL` | libSQL database URL |
| `TURSO_AUTH_TOKEN` | libSQL auth token |
| `SESSION_SECRET` | HMAC secret for the session cookie |
| `NEXT_PUBLIC_GITHUB_APP_SLUG` | GitHub App slug used in the install URL |
| `GITHUB_APP_ID` | GitHub App ID (pending App creation) |
| `GITHUB_APP_PRIVATE_KEY` | GitHub App private key, PEM (pending) |
| `GITHUB_WEBHOOK_SECRET` | Webhook signature secret (pending) |
| `GITHUB_OAUTH_CLIENT_ID` | OAuth app client ID (pending) |
| `GITHUB_OAUTH_CLIENT_SECRET` | OAuth app client secret (pending) |

Tables are created automatically (`mergegate_installations`,
`mergegate_installation_repos`, `mergegate_repo_settings`,
`mergegate_analyses`).

## Develop

```bash
npm install
npm run dev
```

## License

MIT — part of the [Loophalt](https://github.com/loophalt) family.
