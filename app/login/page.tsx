import SiteNav, { SiteFooter } from "@/components/SiteNav";
import { getSessionUser } from "@/lib/session";
import { oauthConfigured } from "@/lib/github";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const params = await searchParams;
  const ready = oauthConfigured();

  return (
    <>
      <SiteNav user={null} />
      <div className="login-wrap">
        <div className="login-card">
          <h1>Login with GitHub</h1>
          {ready ? (
            <>
              <p>
                Sign in with the GitHub account that owns your repos. MergeGate only asks
                for your public profile — repo access comes from installing the GitHub App,
                never from your login.
              </p>
              {params.state === "error" ? (
                <div className="pending">That sign-in attempt didn&rsquo;t complete. Please try again.</div>
              ) : null}
              <a className="btn btn-primary" href="/api/auth/github" style={{ fontSize: "16px", padding: "13px 26px" }}>
                Continue with GitHub
              </a>
            </>
          ) : (
            <>
              <div className="pending">
                <b>Setup pending.</b> GitHub OAuth is not configured on this deployment yet —
                the <code>GITHUB_OAUTH_CLIENT_ID</code> and <code>GITHUB_OAUTH_CLIENT_SECRET</code>{" "}
                environment variables have not been set, so there is no login to complete.
                Nothing here is faked: once the OAuth app is created and the variables are
                set, this button goes live.
              </div>
              <p>
                In the meantime the dashboard is open in demo mode, seeded with the real
                MergeGate dogfood results from the Loophalt queue.
              </p>
              <a className="btn btn-primary" href="/dashboard" style={{ fontSize: "16px", padding: "13px 26px" }}>
                Open the demo dashboard
              </a>
            </>
          )}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
