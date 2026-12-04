import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { AgentExecutionError, runAgent } from "@/lib/agent";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const receivedBuffer = Buffer.from(authorization);
  const expectedBuffer = Buffer.from(expected);
  return Boolean(secret && receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer));
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const result = await runAgent();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Agent run failed.", error);
    const message = error instanceof Error ? error.message : "Unknown agent error.";
    const recordedRunId = error instanceof AgentExecutionError ? error.runId : null;
    let runId = recordedRunId;
    if (!runId) {
      try {
        const failedRun = await prisma.agentRun.create({ data: { status: "FAILED", error: message } });
        runId = failedRun.id;
      } catch (recordError) {
        console.error("Could not persist failed agent run.", recordError);
      }
    }
    return NextResponse.json({ status: "FAILED", runId, error: message }, { status: 500 });
  }
}
