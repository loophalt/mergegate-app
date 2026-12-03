import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MergeGate — PR triage you control from the web: slop scoring, duplicate detection, AI-policy enforcement",
  description:
    "MergeGate scores every incoming pull request for AI slop, catches duplicate and competing PRs, and enforces your AI-contribution policy. Install the GitHub App and control everything from this dashboard — no config files.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
