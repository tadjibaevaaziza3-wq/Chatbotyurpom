# Social Media Automation Agent — Project Specification

> **Handoff doc for Claude Code.** Read this fully before generating any code. Ask me before deviating from anything marked `[LOCKED]`.

---

## 1. Product Summary

A Telegram-first SaaS where users describe their business (or paste a website URL) and the agent generates on-brand social media posts — text in **RU / UZ / EN** plus AI images — then publishes them to the user's connected social accounts on a schedule.

**Three personas:**

1. **End user** — interacts almost entirely via Telegram bot. Submits a project, previews AI-generated posts, regenerates, approves, schedules.
2. **Admin** — web dashboard. Approves new users, sees usage + cost per user, sees every post generated, sets pricing/credits.
3. **Super-admin** — same as admin + can manage other admins and global config.

---

## 2. Tech Stack `[LOCKED]`

| Layer           | Choice                                                                                                                | Why                                                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Framework       | **Next.js 15 (App Router, TypeScript)**                                                                               | Single deploy target for admin UI + API + webhooks                                                                                   |
| Hosting         | **Vercel**                                                                                                            | User requirement                                                                                                                     |
| Database        | **Neon Postgres** (serverless driver)                                                                                 | Works natively with Vercel, generous free tier, branching                                                                            |
| ORM             | **Drizzle**                                                                                                           | Lightweight, great with serverless, type-safe                                                                                        |
| Background jobs | **Inngest**                                                                                                           | Handles long-running image gen + scheduled posts. Vercel Cron is insufficient (10s hobby / 60s pro timeout; no per-post scheduling). |
| Object storage  | **Vercel Blob**                                                                                                       | Store generated images                                                                                                               |
| Admin UI        | **shadcn/ui + Tailwind**                                                                                              | Fast, clean                                                                                                                          |
| Admin auth      | **NextAuth (Credentials + Email magic link)**                                                                         | Admin-only, not for end users                                                                                                        |
| Text AI         | **Anthropic Claude** (`claude-sonnet-4-5` for generation, `claude-haiku-4-5` for cheap tasks like language detection) | User requirement                                                                                                                     |
| Image AI        | **Replicate** (`black-forest-labs/flux-1.1-pro` default; fallback `stability-ai/sdxl`)                                | User requirement                                                                                                                     |
| Bot             | **Telegram Bot API via webhook** (no polling — serverless-hostile)                                                    | Native fit for Vercel                                                                                                                |
| Encryption      | **`@noble/ciphers`** AES-GCM for OAuth tokens at rest                                                                 | Tokens must never be stored plaintext                                                                                                |
| Rate limiting   | **Upstash Redis + `@upstash/ratelimit`**                                                                              | Serverless-native                                                                                                                    |
| Observability   | **Vercel logs + Sentry**                                                                                              |                                                                                                                                      |

---

## 3. Architecture

```
┌────────────────┐        ┌───────────────────────────────┐
│ Telegram Bot   │◀──────▶│  /api/telegram/webhook        │
└────────────────┘        │  (Next.js Route Handler)      │
                          └──────────────┬────────────────┘
                                         │
┌────────────────┐        ┌──────────────▼────────────────┐
│ Admin (Web UI) │◀──────▶│  Next.js App Router pages     │
└────────────────┘        │  + /api/admin/*               │
                          └──────────────┬────────────────┘
                                         │
                          ┌──────────────▼────────────────┐
                          │  Inngest Functions            │
                          │  - generate.post              │
                          │  - generate.image             │
                          │  - publish.post               │
                          │  - schedule.trigger (cron)    │
                          └──┬────────────┬───────────────┘
                             │            │
            ┌────────────────▼──┐   ┌─────▼────────────────────┐
            │ Anthropic / Replicate │ │ Platform adapters       │
            │ / Vercel Blob         │ │ (Telegram/IG/FB/X/LI)   │
            └───────────────────┘   └──────────────────────────┘
                                         │
                                ┌────────▼─────────┐
                                │ Neon Postgres    │
                                └──────────────────┘
```

**Key design rule:** Every Telegram webhook call returns 200 in < 1 second. Any work that takes longer (image gen, publishing) is queued to Inngest.

---

## 4. Data Model

Use Drizzle schema in `src/db/schema.ts`. All IDs are `cuid2`. Timestamps `created_at` / `updated_at` on every table.

See `src/db/schema.ts` for implementation. Key tables: `users`, `admins`, `projects`, `social_accounts`, `posts`, `post_publications`, `usage_events`, `pricing_config`, `approval_audit`.

**Indexes:** `posts(user_id, status)`, `posts(scheduled_for) WHERE status = 'scheduled'`, `usage_events(user_id, created_at DESC)`, `users(approval_status)`.

---

## 5. Telegram Bot — Conversation Flow

Use **`grammy`** framework (TypeScript, webhook-friendly). Store conversation state in Postgres, not in-memory.

### 5.1 Commands

| Command       | Behavior                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/start`      | Register user if new → set status `pending` → reply with "Awaiting admin approval" in their Telegram language (auto-detect, fallback EN). If already approved, show main menu.  |
| `/newproject` | Wizard: name → website OR description → brand voice → target audience → default language → save.                                                                                |
| `/projects`   | List projects with inline buttons to select.                                                                                                                                    |
| `/newpost`    | Requires active project. Then: language picker → topic/prompt → auto-generate (see §5.2).                                                                                       |
| `/scheduled`  | List upcoming scheduled posts with cancel buttons.                                                                                                                              |
| `/connect`    | Send inline button linking to `https://<app>/connect?token=<one-time-token>` — web page that runs OAuth for chosen platform.                                                    |
| `/accounts`   | List connected social accounts, status, disconnect buttons.                                                                                                                     |
| `/credits`    | Show remaining credits + usage summary.                                                                                                                                         |
| `/help`       | Context-aware help in user's language.                                                                                                                                          |
| `/lang`       | Change preferred language.                                                                                                                                                      |

### 5.2 Post preview card (sent after generation)

```
📝 [Generated text, formatted per platform]

🎨 [Attached image]

[🔁 Regenerate text] [🎨 Regenerate image] [✏️ Edit image prompt]
[📅 Schedule]         [🚀 Publish now]       [❌ Discard]
```

### 5.3 Hard rules

- User must be `approved` to use anything except `/start`, `/help`, `/lang`.
- If `credits_remaining <= 0` and plan is `trial` or `basic` → block generation, send message to top up (admin-approved top-ups only in MVP).
- Every generation attempt logs a `usage_events` row BEFORE the API call (status pending) and updates it with actual cost after.

---

## 6. AI Generation

### 6.1 Text (Anthropic)

Single entry point: `src/lib/ai/generate-text.ts`

- System prompt hard-codes language output (never mix languages in one post).
- Uzbek: support both Latin and Cyrillic — default Latin unless project sets otherwise.
- Platform rules:
  - Twitter/X: ≤ 280 chars, 1–2 hashtags
  - Instagram: 1–3 paragraphs + emojis + 5–15 hashtags
  - LinkedIn: professional tone, 3–6 paragraphs, 0–3 hashtags
  - Facebook: 1–2 paragraphs, conversational
  - Telegram: medium length, can use markdown
- If `website_url` present but `scraped_context` null, fetch + extract text with `@mozilla/readability` first time, cache forever on the project row.

### 6.2 Image (Replicate)

Entry point: `src/lib/ai/generate-image.ts`

- Derived prompt: Claude Haiku call that turns the post text into a short Flux prompt, adds brand consistency hints from `project.brand_voice`.
- Safety: reject prompts with blocked terms (maintain a small deny-list; reject all persons-of-politics style prompts).
- Replicate returns a temp URL → immediately download and re-upload to Vercel Blob.
- Aspect ratio per platform: IG feed `4:5`, IG story / Reels cover `9:16`, X/FB/LI `16:9`, TG `1:1`.

### 6.3 Cost tracking

Every call logs a `usage_events` row with actual cost. Pricing constants in `src/lib/pricing.ts`. Charge to user = cost × `pricing_config.*_markup_multiplier`.

---

## 7. Social Platform Adapters

Common interface in `src/lib/social/adapter.ts`.

**Implement in this order** (complexity low→high):

1. **Telegram channels** — simplest. No OAuth. Just `sendPhoto` / `sendMessage`.
2. **X / Twitter** — OAuth 2.0 PKCE, v2 `POST /2/tweets`. Free tier caps at 500 posts/month.
3. **Facebook Pages** — OAuth + `pages_manage_posts` scope → app review required.
4. **Instagram Business** — container + publish. App review required. Personal IG accounts do NOT work.
5. **LinkedIn** — `w_member_social` / `w_organization_social`. Marketing Developer Platform approval hardest.

**IMPORTANT:** Meta, LinkedIn, and X developer reviews can take 2–6 weeks. Build Telegram + X first.

---

## 8. Billing / Credits (MVP version)

- New approved user starts with `credits_remaining = pricing_config.default_trial_credits_usd`.
- Every `usage_events` decrements by `cost_usd × markup`.
- When ≤ 0: generation blocked.
- Admin can adjust credits manually.
- **No Stripe in MVP.**

---

## 9. Admin Panel

Routes under `/admin/*` protected by NextAuth. Tables + shadcn `<DataTable>` + basic filters. No fancy dashboards for MVP.

---

## 10. Environment Variables

See `.env.example`.

---

## 11. Repository Layout

See actual tree under `src/`.

---

## 12. Implementation Milestones

- **M1** Foundation (scaffold + deploy)
- **M2** Telegram bot skeleton
- **M3** Projects + AI text generation
- **M4** AI image generation + Inngest
- **M5** Scheduling
- **M6** Social: Telegram channels
- **M7** Social: X/Twitter
- **M8** Social: Meta (FB + IG)
- **M9** Social: LinkedIn
- **M10** Admin polish
- **M11** Hardening

---

## 13. Non-negotiables

- **OAuth tokens NEVER stored unencrypted.** AES-GCM via `src/lib/crypto.ts`.
- **Telegram webhook verifies secret header.** Reject otherwise.
- **Every external API call wrapped in try/catch with typed errors.**
- **Rate limit** Telegram per user (20 msgs/min) and Claude per user (30/hour).
- **No PII in logs.** User IDs only.
- **zod on every API body.**
- **Migrations never edited in-place** — always add new.
- **RU/UZ/EN output must be clean** — post-gen script-ratio assert + one regen.

---

## 14. README

See `README.md`.

---

## 15. Out of scope (for MVP)

Stripe, teams, video, A/B, analytics pull-back, mobile app, white-label.

---

## 16. First action for Claude Code

1. Confirm you've read this file.
2. Propose the exact `package.json` dependencies + versions.
3. Propose the Drizzle schema file as first PR.
4. Stop and wait for my approval before proceeding past M1.
