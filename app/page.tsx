import { prisma } from "@/lib/prisma";
import { RunAgentButton } from "@/app/run-agent-button";
import Link from "next/link";

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function formatDate(date: Date) {
  return dateFormat.format(date);
}

export default async function Home() {
  let runs: Awaited<ReturnType<typeof prisma.agentRun.findMany>> = [];
  let leads: Awaited<ReturnType<typeof prisma.lead.findMany>> = [];
  let databaseReady = true;
  try {
    [runs, leads] = await Promise.all([
      prisma.agentRun.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
      prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    ]);
  } catch (error) {
    databaseReady = false;
    console.error("Could not load Leadbot dashboard data.", error);
  }

  const successfulRuns = runs.filter((run) => run.status === "SUCCESS");
  const averageScore = leads.length
    ? (leads.reduce((sum, lead) => sum + (lead.score ?? 0), 0) / leads.length).toFixed(1)
    : "—";

  return (
    <main className="min-h-screen bg-[#07110f] text-slate-100 selection:bg-emerald-300 selection:text-emerald-950">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between border-b border-white/10 pb-6">
          <Link className="flex items-center gap-3" href="/" aria-label="Leadbot home">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-300 text-lg font-bold text-emerald-950">L</span>
            <span className="text-xl font-semibold tracking-tight">Leadbot<span className="text-emerald-300">.</span></span>
          </Link>
          <div className="flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/5 px-3 py-1.5 text-xs font-medium text-emerald-200">
            <span className="size-1.5 rounded-full bg-emerald-300" /> Daily intelligence
          </div>
        </header>

        <section className="flex flex-col justify-between gap-8 py-12 sm:flex-row sm:items-end sm:py-16">
          <div className="max-w-2xl">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-300">Your prospecting command center</p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Good leads start with <span className="text-emerald-300">good signals.</span></h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">Fresh opportunities and a daily briefing, researched by AI and ready for your team.</p>
          </div>
          <RunAgentButton />
        </section>

        {!databaseReady && (
          <div role="status" className="mb-6 rounded-xl border border-amber-300/20 bg-amber-300/5 px-4 py-3 text-sm text-amber-100">
            The database is not reachable right now. Check DATABASE_URL and DIRECT_URL to load live activity.
          </div>
        )}

        <section aria-label="Leadbot overview" className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "New leads", value: leads.length, detail: "recently captured" },
            { label: "Successful runs", value: successfulRuns.length, detail: "in recent activity" },
            { label: "Average fit score", value: averageScore, detail: "out of 10" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
              <p className="text-sm text-slate-400">{stat.label}</p>
              <div className="mt-4 flex items-end justify-between">
                <p className="text-3xl font-semibold tracking-tight">{stat.value}</p>
                <p className="pb-1 text-xs text-slate-500">{stat.detail}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div><h2 className="font-semibold">Recent leads</h2><p className="mt-1 text-xs text-slate-500">The latest opportunities surfaced by Leadbot</p></div>
              <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-slate-400">{leads.length} shown</span>
            </div>
            {leads.length ? (
              <div className="divide-y divide-white/[0.07]">
                {leads.map((lead) => (
                  <article key={lead.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <h3 className="truncate font-medium">{lead.name}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-400">{lead.notes || "No additional notes"}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {lead.website && <a className="text-emerald-200 hover:underline" href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`} target="_blank" rel="noreferrer">{lead.website}</a>}
                        {lead.email && <a className="hover:text-slate-300" href={`mailto:${lead.email}`}>{lead.email}</a>}
                        <span>{formatDate(lead.createdAt)}</span>
                      </div>
                    </div>
                    <span className="w-fit rounded-lg border border-emerald-300/15 bg-emerald-300/5 px-2.5 py-1.5 text-sm font-semibold text-emerald-200">{lead.score ?? "—"}<span className="ml-1 text-xs font-normal text-emerald-200/60">/10</span></span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="px-5 py-14 text-center"><p className="font-medium text-slate-300">No leads yet</p><p className="mt-2 text-sm text-slate-500">Run your first research briefing to see qualified leads here.</p></div>
            )}
          </div>

          <aside className="rounded-2xl border border-white/10 bg-white/[0.025]">
            <div className="border-b border-white/10 px-5 py-4"><h2 className="font-semibold">Agent activity</h2><p className="mt-1 text-xs text-slate-500">Recent research runs</p></div>
            {runs.length ? (
              <ol className="divide-y divide-white/[0.07]">
                {runs.map((run) => (
                  <li key={run.id} className="px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className={`rounded-full px-2 py-1 text-[10px] font-semibold tracking-wide ${run.status === "SUCCESS" ? "bg-emerald-300/10 text-emerald-200" : run.status === "FAILED" ? "bg-rose-300/10 text-rose-200" : "bg-amber-300/10 text-amber-100"}`}>{run.status}</span>
                      <time className="text-xs text-slate-500">{formatDate(run.createdAt)}</time>
                    </div>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-300">{run.summary || run.error || "Research run in progress…"}</p>
                    <p className="mt-2 text-xs text-slate-500">{run.leadsFound} new {run.leadsFound === 1 ? "lead" : "leads"}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="px-5 py-14 text-center"><p className="font-medium text-slate-300">Nothing in the log</p><p className="mt-2 text-sm text-slate-500">Your run history will appear here.</p></div>
            )}
          </aside>
        </section>
        <footer className="mt-12 border-t border-white/10 py-6 text-center text-xs text-slate-600">Leadbot · AI assisted prospect research</footer>
      </div>
    </main>
  );
}
