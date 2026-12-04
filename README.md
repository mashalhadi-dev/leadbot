# Leadbot — Autonomous B2B Prospecting & Daily Briefing Engine

> **Stop hunting leads manually. Let an autonomous AI agent research high-intent prospects, score fit, sync to your database & spreadsheets, and land a clean briefing in your inbox—every single morning.**

[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/Gemini%20API-Search%20Grounded-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![Vercel](https://img.shields.io/badge/Vercel-Cron%20Ready-000000?style=for-the-badge&logo=vercel)](https://vercel.com/)

---

## Why Leadbot?

Most outbound pipelines stall before a single outreach message is sent. Teams waste hours digging through search results, copying notes by hand into spreadsheets, and re-checking companies already stored in their database.

**Leadbot** turns lead discovery into a repeatable, automated intelligence workflow:

1. **Live Web Research:** Uses Google Gemini (`@google/genai`) with **Google Search grounding** to discover active companies, buying signals, and relevant context.
2. **Structured Qualification & Deduplication:** Scores each lead (`1–10` fit score), captures actionable notes, prevents duplicate websites in PostgreSQL via Prisma, and logs every `AgentRun`.
3. **Instant Spreadsheet Sync:** Appends newly saved leads directly into **Google Sheets** and tracks sync status (`sentToSheet`).
4. **Daily Inbox Briefings:** Sends clean HTML and plain-text summary emails over **Gmail SMTP** via Nodemailer—or runs on demand from the **Prospecting Command Center** dashboard.

---

## How It Works

```text
  [Vercel Cron / Manual Trigger]
                 │
                 ▼
      GET /api/agent (Bearer Auth)
                 │
                 ▼
   Gemini API + Google Search Grounding
     (Research, Score 1-10, Summary)
                 │
                 ▼
  Supabase PostgreSQL (via Prisma ORM)
   (Save AgentRun + Deduplicate Leads)
         ┌───────┴───────┐
         ▼               ▼
  Google Sheets    Gmail SMTP Digest
  (Append Rows)    (Daily Briefing)
```

---

## Core Features

- **Prospecting Command Center (`/`):** Track total captured leads, successful runs, average fit score, filter/search leads, and review run history in one place.
- **Dynamic Model Switching (`/api/models`):** List available Gemini models dynamically and switch models without rewriting core agent logic.
- **Clean Error & Warning Handling:** Surfaces clear, human-readable status messages and integration warnings instead of raw JSON dumps.
- **Graceful Degradation:** Continues saving runs and leads cleanly even if optional integrations like Google Sheets or email alerts are not yet configured.
- **Automated Daily Schedule:** Pre-configured in `vercel.json` to trigger `/api/agent` on a daily cron schedule (`0 4 * * *` UTC / `09:00 AM PKT`).

---

## Tech Stack

| Layer | Technology | Role in Leadbot |
| :--- | :--- | :--- |
| **App Framework** | Next.js (App Router) + TypeScript | Full-stack web UI, server components, and `/api/agent` cron endpoint |
| **AI & Research** | Google Gemini API (`@google/genai`) | Search-grounded lead discovery, scoring (`1–10`), and run summaries |
| **Database & ORM** | Supabase (PostgreSQL) + Prisma ORM | Persistent storage for `AgentRun` logs and deduplicated `Lead` records |
| **Spreadsheet Sync** | Google Sheets API (`googleapis`) | Automated row appending for sales and operations handoff |
| **Notifications** | Nodemailer (Gmail SMTP) | Scheduled digest emails with top opportunities |
| **Hosting & Cron** | Vercel + Vercel Cron Jobs | Serverless deployment and scheduled automated triggers |

---

## Project Structure

```text
├── app/
│   ├── api/
│   │   ├── agent/route.ts      # Protected cron & trigger endpoint (CRON_SECRET)
│   │   └── models/route.ts     # Dynamic Gemini model listing endpoint
│   ├── run-agent-button.tsx    # Interactive manual run trigger
│   ├── page.tsx                # Prospecting Command Center dashboard
│   └── layout.tsx              # Root layout & styling
├── lib/
│   ├── agent.ts                # Gemini research, scoring, and Prisma persistence
│   ├── sheets.ts               # Google Sheets service account append logic
│   ├── email.ts                # Nodemailer SMTP digest sender
│   └── prisma.ts               # Prisma client singleton
├── prisma/
│   └── schema.prisma           # AgentRun & Lead data models
└── vercel.json                 # Daily cron schedule configuration
```

---

## Quick Start

### 1. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd leadbot
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Update your `.env` file with the following variables:

```env
# Supabase PostgreSQL (URI-encode special characters like @ as %40 in password)
DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"

# Gemini API
GEMINI_API_KEY="your_gemini_api_key"
GEMINI_MODEL="gemini-2.5-flash"

# Security & Research Query
CRON_SECRET="generate_a_long_random_secret"
AGENT_QUERY="Find B2B SaaS or AI companies showing recent hiring or expansion signals."

# Google Sheets Service Account
GOOGLE_SERVICE_ACCOUNT_EMAIL="leadbot-sheets@your-project.iam.gserviceaccount.com"
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEET_ID="your_google_spreadsheet_id"

# Gmail SMTP Alerts
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_16_char_gmail_app_password"
ALERT_TO_EMAIL="recipient@example.com"
```

> **Tip:** Share your target Google Sheet with `GOOGLE_SERVICE_ACCOUNT_EMAIL` with **Editor** permissions before running sheet sync.

### 3. Push Schema & Launch Local App

```bash
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to trigger a research run from the dashboard.

---

## Deploying to Vercel with Cron

1. Push your repository to GitHub and import the project into **Vercel**.
2. Add all required environment variables under **Project Settings → Environment Variables**.
3. Deploy the project—Vercel automatically reads `vercel.json` and schedules `GET /api/agent` with `Authorization: Bearer <CRON_SECRET>`.

---

## Roadmap Ideas

- [ ] Multi-niche scheduled profiles & ICP presets
- [ ] CSV export and CRM webhook push (HubSpot / Slack)
- [ ] Lead enrichment & outreach draft generator per high-score prospect

---

## License

Built for automated B2B prospecting workflows. Add your preferred license (such as MIT) before open-sourcing.