/**
 * GitHub App plumbing: RS256 JWT minting (node crypto only), installation
 * access tokens, and the small slice of the GitHub API MergeGate needs.
 * Everything here is inert until GITHUB_APP_ID + GITHUB_APP_PRIVATE_KEY are
 * configured — callers check appConfigured() first.
 */
import { createSign } from "crypto";
import { COMMENT_MARKER, normalizePr, type NormalizedPr } from "./mergegate";

export function appConfigured(): boolean {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY);
}

export function oauthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_OAUTH_CLIENT_ID && process.env.GITHUB_OAUTH_CLIENT_SECRET
  );
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** Mint a GitHub App JWT (RS256), valid 10 minutes. */
export function createAppJwt(): string {
  const appId = process.env.GITHUB_APP_ID;
  const key = (process.env.GITHUB_APP_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (!appId || !key) throw new Error("GitHub App credentials are not configured");
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({ iat: now - 60, exp: now + 600, iss: appId })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  const signature = base64url(signer.sign(key));
  return `${header}.${payload}.${signature}`;
}

export async function getInstallationToken(installationId: number): Promise<string> {
  const jwt = createAppJwt();
  const res = await fetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "mergegate-app/0.1.0",
      },
    }
  );
  if (!res.ok) {
    throw new Error(`installation token request failed: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function ghRequest(
  token: string,
  method: string,
  path: string,
  body?: unknown
): Promise<any> {
  const url = path.startsWith("http") ? path : `https://api.github.com${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mergegate-app/0.1.0",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}

export async function ghGetAll(
  token: string,
  path: string,
  perPage = 100,
  maxPages = 10
): Promise<any[]> {
  const items: any[] = [];
  const sep = path.includes("?") ? "&" : "?";
  for (let page = 1; page <= maxPages; page++) {
    const chunk = await ghRequest(
      token,
      "GET",
      `${path}${sep}per_page=${perPage}&page=${page}`
    );
    if (!chunk || !chunk.length) break;
    items.push(...chunk);
    if (chunk.length < perPage) break;
  }
  return items;
}

export async function fetchPrFull(
  token: string,
  repo: string,
  number: number
): Promise<NormalizedPr | null> {
  const pr = await ghRequest(token, "GET", `/repos/${repo}/pulls/${number}`);
  if (!pr) return null;
  const files = await ghGetAll(token, `/repos/${repo}/pulls/${number}/files`);
  const commits = await ghGetAll(token, `/repos/${repo}/pulls/${number}/commits`);
  return normalizePr(pr, files, commits);
}

export async function upsertComment(
  token: string,
  repo: string,
  number: number,
  body: string
): Promise<void> {
  const comments = await ghGetAll(token, `/repos/${repo}/issues/${number}/comments`);
  for (const c of comments || []) {
    if ((c?.body || "").includes(COMMENT_MARKER)) {
      await ghRequest(token, "PATCH", `/repos/${repo}/issues/comments/${c.id}`, { body });
      return;
    }
  }
  await ghRequest(token, "POST", `/repos/${repo}/issues/${number}/comments`, { body });
}

export async function addLabels(
  token: string,
  repo: string,
  number: number,
  labels: string[]
): Promise<void> {
  if (!labels.length) return;
  await ghRequest(token, "POST", `/repos/${repo}/issues/${number}/labels`, { labels });
}

export async function createCheckRun(
  token: string,
  repo: string,
  headSha: string,
  conclusion: string,
  title: string,
  summary: string
): Promise<void> {
  await ghRequest(token, "POST", `/repos/${repo}/check-runs`, {
    name: "MergeGate",
    head_sha: headSha,
    status: "completed",
    conclusion,
    output: { title, summary: summary.slice(0, 60000) },
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */
