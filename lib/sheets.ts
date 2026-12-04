import { google } from "googleapis";
import type { Lead } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function appendLeadsToSheet(leads: Lead[]): Promise<number> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!email || !privateKey || !spreadsheetId) {
    console.warn("Google Sheets sync skipped: set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_SHEET_ID.");
    return 0;
  }
  if (!leads.length) return 0;

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const header = await sheets.spreadsheets.values.get({ spreadsheetId, range: "A1:F1" });
  if (!header.data.values?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: "A1:F1",
      valueInputOption: "RAW",
      requestBody: { values: [["Date", "Name", "Website", "Email", "Score", "Notes"]] },
    });
  }
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: "A:F",
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: leads.map((lead) => [lead.createdAt.toISOString(), lead.name, lead.website ?? "", lead.email ?? "", lead.score ?? "", lead.notes ?? ""]),
    },
  });
  await prisma.lead.updateMany({ where: { id: { in: leads.map((lead) => lead.id) } }, data: { sentToSheet: true } });
  return leads.length;
}
