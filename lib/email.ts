import nodemailer from "nodemailer";
import type { Lead } from "@prisma/client";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export async function sendRunDigest({ summary, leads, createdAt }: { summary: string; leads: Lead[]; createdAt: Date }) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const to = process.env.ALERT_TO_EMAIL;
  if (!user || !pass || !to) {
    console.warn("Email digest skipped: set SMTP_USER, SMTP_PASS, and ALERT_TO_EMAIL.");
    return false;
  }
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  const date = createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  const leadText = leads.length
    ? leads.map((lead, index) => `${index + 1}. ${lead.name} — ${lead.score ?? "—"}/10\n   ${lead.website ?? "No website"} | ${lead.email ?? "No public email"}\n   ${lead.notes ?? ""}`).join("\n\n")
    : "No new leads were found in this run.";
  const leadHtml = leads.length
    ? leads.map((lead) => `<tr><td style="padding:12px;border-bottom:1px solid #e5e7eb"><strong>${escapeHtml(lead.name)}</strong><br><span style="color:#64748b">${escapeHtml(lead.notes ?? "")}</span></td><td style="padding:12px;border-bottom:1px solid #e5e7eb;white-space:nowrap">${lead.score ?? "—"}/10</td><td style="padding:12px;border-bottom:1px solid #e5e7eb">${escapeHtml(lead.website ?? "—")}<br>${escapeHtml(lead.email ?? "—")}</td></tr>`).join("")
    : `<tr><td style="padding:12px">No new leads were found in this run.</td></tr>`;

  await transport.sendMail({
    from: `Leadbot <${user}>`,
    to,
    subject: `Leadbot briefing — ${date}`,
    text: `Leadbot daily briefing (${date})\n\n${summary}\n\nTop leads:\n${leadText}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:760px;margin:auto;color:#172033"><p style="color:#64748b">DAILY BRIEFING · ${escapeHtml(date)}</p><h1 style="font-size:24px">Leadbot found ${leads.length} new ${leads.length === 1 ? "lead" : "leads"}</h1><p style="line-height:1.6">${escapeHtml(summary)}</p><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th style="padding:12px;background:#f1f5f9">Lead</th><th style="padding:12px;background:#f1f5f9">Score</th><th style="padding:12px;background:#f1f5f9">Contact</th></tr></thead><tbody>${leadHtml}</tbody></table></div>`,
  });
  await transport.close();
  return true;
}
