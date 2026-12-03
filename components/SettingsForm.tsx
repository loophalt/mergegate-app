"use client";

/**
 * Per-repo settings form — the heart of the web control plane. Saves to
 * mergegate_repo_settings via /api/settings; the webhook engine reads these
 * values for every analysis. No config file involved.
 */
import { useState } from "react";
import type { RepoSettings } from "@/lib/db";

export default function SettingsForm({ initial }: { initial: RepoSettings }) {
  const [warn, setWarn] = useState(String(initial.warn_threshold));
  const [fail, setFail] = useState(
    initial.fail_threshold === null ? "" : String(initial.fail_threshold)
  );
  const [labels, setLabels] = useState(initial.labels_enabled);
  const [duplicates, setDuplicates] = useState(initial.duplicates_enabled);
  const [aiRequired, setAiRequired] = useState(initial.ai_disclosure_required);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [updatedAt, setUpdatedAt] = useState(initial.updated_at || "");

  async function save() {
    setState("saving");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: initial.repo,
          warn_threshold: Number(warn),
          fail_threshold: fail.trim() === "" ? null : Number(fail),
          labels_enabled: labels,
          duplicates_enabled: duplicates,
          ai_disclosure_required: aiRequired,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const saved = (await res.json()) as RepoSettings;
      setUpdatedAt(saved.updated_at || "");
      setState("saved");
      setTimeout(() => setState("idle"), 2600);
    } catch {
      setState("error");
    }
  }

  return (
    <div className="settings-card">
      <h3>{initial.repo}</h3>
      <div className="upd">
        {updatedAt ? `last saved ${updatedAt} UTC` : "using defaults — not saved yet"}
      </div>
      <div className="set-grid">
        <div className="set-field">
          <label htmlFor={`warn-${initial.repo}`}>Slop warn threshold</label>
          <input
            id={`warn-${initial.repo}`}
            type="number"
            min={0}
            max={100}
            value={warn}
            onChange={(e) => setWarn(e.target.value)}
          />
          <div className="hint">Score at or above this → band &ldquo;medium&rdquo;, check run goes neutral.</div>
        </div>
        <div className="set-field">
          <label htmlFor={`fail-${initial.repo}`}>Slop fail threshold</label>
          <input
            id={`fail-${initial.repo}`}
            type="number"
            min={0}
            max={100}
            placeholder="off"
            value={fail}
            onChange={(e) => setFail(e.target.value)}
          />
          <div className="hint">Empty = off. Score at or above this → check run fails (blocks merge with branch protection).</div>
        </div>
        <div className="set-field">
          <label>Automation</label>
          <div className="set-checks">
            <label className="chk">
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
              Apply mergegate:* labels
            </label>
            <label className="chk">
              <input type="checkbox" checked={duplicates} onChange={(e) => setDuplicates(e.target.checked)} />
              Duplicate / competing-PR detection
            </label>
            <label className="chk">
              <input type="checkbox" checked={aiRequired} onChange={(e) => setAiRequired(e.target.checked)} />
              Require AI disclosure on PRs
            </label>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <button className="btn btn-primary btn-sm" onClick={save} disabled={state === "saving"}>
          {state === "saving" ? "Saving…" : "Save settings"}
        </button>
        {state === "saved" ? <span className="saved-msg">Saved — the webhook engine now uses these values.</span> : null}
        {state === "error" ? <span className="err-msg">Save failed — check the values and try again.</span> : null}
      </div>
    </div>
  );
}
