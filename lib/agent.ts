import { GoogleGenAI } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { appendLeadsToSheet } from "@/lib/sheets";
import { sendRunDigest } from "@/lib/email";

export const DEFAULT_AGENT_PROMPT =
  "Find high-intent B2B leads in the target niche using recent, verifiable web research. Prioritize organizations showing a current buying signal, expansion, hiring, a new launch, or an explicit need. Return a concise daily intelligence briefing and up to 10 qualified organizations. Only include public business contact emails when clearly listed; never guess an email address. Prefer an official website. Score lead fit from 1 (weak) to 10 (excellent), and explain the evidence and buying signal in notes.";

const MODEL = "gemini-2.5-flash";

export type AgentLead = {
  name: string;
  website: string | null;
  email: string | null;
  score: number;
  notes: string;
};

type AgentResearch = { summary: string; leads: AgentLead[] };

export class AgentExecutionError extends Error {
  constructor(
    message: string,
    readonly runId: string | null,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AgentExecutionError";
  }
}

function readResearch(text: string): AgentResearch {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Gemini response did not contain a JSON object.");

  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object") throw new Error("Gemini response JSON was not an object.");
  const data = parsed as Record<string, unknown>;
  if (typeof data.summary !== "string" || !Array.isArray(data.leads)) {
    throw new Error("Gemini response must include a summary and leads array.");
  }

  const leads = data.leads.slice(0, 10).flatMap((item): AgentLead[] => {
    if (!item || typeof item !== "object") return [];
    const lead = item as Record<string, unknown>;
    if (typeof lead.name !== "string" || !lead.name.trim()) return [];
    const score = Number(lead.score);
    return [{
      name: lead.name.trim().slice(0, 200),
      website: typeof lead.website === "string" && lead.website.trim() ? lead.website.trim().slice(0, 2048) : null,
      email: typeof lead.email === "string" && lead.email.trim() ? lead.email.trim().slice(0, 320) : null,
      score: Number.isFinite(score) ? Math.max(1, Math.min(10, Math.round(score))) : 1,
      notes: typeof lead.notes === "string" ? lead.notes.trim().slice(0, 4000) : "",
    }];
  });
  return { summary: data.summary.trim().slice(0, 8000), leads };
}

function canonicalWebsite(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return `${url.hostname.toLowerCase().replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    return value.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  }
}

export async function runAgent(query = process.env.AGENT_QUERY?.trim() || DEFAULT_AGENT_PROMPT) {
  let runId: string | null = null;
  try {
    if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not configured.");

    const run = await prisma.agentRun.create({ data: { status: "RUNNING" } });
    runId = run.id;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: `Research this niche/query for today's briefing: ${query}\n\nUse Google Search for fresh evidence. Return only a JSON object with this shape: {"summary":"short overall briefing","leads":[{"name":"organization","website":"https://... or null","email":"public business email or null","score":1,"notes":"brief evidence and buying signal"}]}. Include no more than 10 leads. Do not invent contact information.`,
      config: { tools: [{ googleSearch: {} }] },
    });
    const rawText = response.text;
    if (!rawText) throw new Error("Gemini returned an empty response.");
    const research = readResearch(rawText);

    let fresh: AgentLead[] = [];
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.lead.findMany({ select: { website: true } });
      const existingWebsites = new Set(existing.map((lead) => canonicalWebsite(lead.website)).filter(Boolean));
      const uniqueInResponse = new Set<string>();
      fresh = research.leads.filter((lead) => {
        const website = canonicalWebsite(lead.website);
        if (!website) return true;
        if (existingWebsites.has(website) || uniqueInResponse.has(website)) return false;
        uniqueInResponse.add(website);
        return true;
      });
      await tx.agentRun.update({ where: { id: run.id }, data: { summary: research.summary, leadsFound: fresh.length } });
      if (!fresh.length) return [];
      return tx.lead.createManyAndReturn({
        data: fresh.map((lead) => ({ ...lead, agentRunId: run.id })),
      });
    }, { isolationLevel: "Serializable" });

    let sheetsSynced = 0;
    try {
      sheetsSynced = await appendLeadsToSheet(saved);
    } catch (error) {
      console.warn("Google Sheets sync failed; leads remain saved in Prisma.", error);
    }

    await prisma.agentRun.update({ where: { id: run.id }, data: { status: "SUCCESS" } });
    try {
      await sendRunDigest({ summary: research.summary, leads: saved, createdAt: run.createdAt });
    } catch (error) {
      console.warn("Email digest failed; agent run completed successfully.", error);
    }

    return {
      runId: run.id,
      status: "SUCCESS" as const,
      summary: research.summary,
      leadsFound: fresh.length,
      duplicatesSkipped: research.leads.length - fresh.length,
      sheetsSynced,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown agent error.";
    if (runId) {
      try {
        await prisma.agentRun.update({ where: { id: runId }, data: { status: "FAILED", error: message } });
      } catch (recordError) {
        console.error("Could not mark agent run as failed.", recordError);
      }
    }
    throw new AgentExecutionError(message, runId, { cause: error });
  }
}
