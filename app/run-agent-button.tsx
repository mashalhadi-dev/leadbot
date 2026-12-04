"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RunAgentButton() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  async function runNow() {
    const secret = window.prompt("Enter the CRON_SECRET configured for this deployment:");
    if (!secret) return;
    setRunning(true);
    setMessage("");
    try {
      const response = await fetch("/api/agent", {
        method: "GET",
        headers: { Authorization: `Bearer ${secret}` },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? `Request failed (${response.status}).`);
      setMessage(`Run complete · ${result.leadsFound} new leads`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The agent run failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={runNow}
        disabled={running}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-200 disabled:cursor-wait disabled:opacity-60"
      >
        <span aria-hidden="true">{running ? "◌" : "↗"}</span>
        {running ? "Researching…" : "Run Agent Now"}
      </button>
      <p className="min-h-5 text-right text-xs text-slate-400" role="status" aria-live="polite">{message}</p>
    </div>
  );
}
