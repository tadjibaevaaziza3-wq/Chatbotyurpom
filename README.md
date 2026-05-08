# Social Agent

Telegram-first social media automation. Users describe their business in a Telegram bot; the agent generates on-brand posts (RU / UZ / EN) with AI images and publishes to connected social accounts on a schedule.

Full product spec: [`PROJECT_SPEC.md`](./PROJECT_SPEC.md).

## What is implemented (M1–M6)

- Next.js 15 app-router scaffold, TypeScript strict
- Neon Postgres + Drizzle ORM + migrations (`pnpm db:generate` / `pnpm db:migrate`)
- Telegram bot via grammy on webhook (`/api/telegram/webhook`)
  - `/start`, `/help`, `/lang`, `/newproject`, `/projects`, `/newpost`, `/scheduled`, `/credits`
  - i18n in Russian, Uzbek (Latin), English
  - Inline keyboard post-preview card (regen text / regen image / schedule / publish / discard)
  - Conversation state persisted in Postgres (`bot_sessions`)
- Anthropic Claude text generation (`claude-sonnet-4-5`) with per-platform copy rules
- Replicate image generation (`black-forest-labs/flux-1.1-pro`) with derived prompts via Haiku
- Language-ratio validation with 1 retry
- Website scraping via `@mozilla/readability` (first-time, cached on the project)
- Vercel Blob for image storage
- Inngest functions: `generate-post`, `regenerate-text`, `regenerate-image`, `publish-post`, `scheduler-tick` (cron every minute)
- Telegram channel publishing adapter (other platforms: stub interface ready)
- Usage + cost tracking, credit debiting, trial-credit seeding on approval
- Admin dashboard behind NextAuth (Credentials + Resend magic link)
  - Overview, Users (approve / reject / suspend / adjust credits), Posts, Usage, Settings
- AES-GCM encryption helper for OAuth tokens at rest
- Upstash Ratelimit wired for Telegram (20/min) and AI calls (30/hour)

## Running locally

```bash
pnpm install
cp .env.example .env.local  # fill values
pnpm db:push                # push schema to Neon
pnpm db:seed                # create super-admin + pricing row
pnpm dev
```

### Generate an encryption key

```bash
openssl rand -hex 32
```

### Configure the Telegram webhook (after deploy)

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -d "url=https://<your-app>.vercel.app/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

## Deploying to Vercel

1. Push to GitHub, import in Vercel.
2. Attach a Neon integration — copies `DATABASE_URL` automatically. Also set `DIRECT_DATABASE_URL` for migrations.
3. Attach Vercel Blob and Vercel Cron (optional; Inngest owns the schedule).
4. Install the Inngest Vercel integration — it syncs `/api/inngest` and manages cron.
5. Fill the remaining env vars from `.env.example`.
6. Run `pnpm db:migrate` as a one-off or via a Vercel build hook.
7. Point the Telegram webhook at `<app>/api/telegram/webhook`.

## Cost notes

- **X / Twitter free tier is 500 posts/month** per app, shared across every connected user. Plan pricing around it.
- **Instagram requires a Business account linked to a Facebook Page.** Personal IG accounts cannot be auto-posted to.
- **Meta + LinkedIn app review** takes 2–6 weeks. Telegram + X are the day-one stack.

## CRM module

A multi-tenant CRM lives under `/admin/crm` (web UI) and `/api/v1/*` (REST). It
shares the same Next.js app, Postgres database, and admin auth.

**Entities:** workspaces · workspace_members · contacts · companies ·
pipelines · stages · deals · activities · notes · tasks · api_keys ·
audit log.

**Universal integration model:** any external system can hit
`/api/v1/{resource}` with an `Authorization: Bearer crm_...` header. Keys are
issued per-workspace at `/admin/crm/api-keys` with fine-grained scopes
(e.g. `contacts:read`, `deals:write`, or `*` for full access). Every write is
audit-logged.

**Quick start:**

1. `pnpm db:push` — pushes the new tables.
2. `pnpm db:seed` — creates the super-admin and a `demo` workspace with a
   default Sales pipeline (Lead → Qualified → Proposal → Negotiation → Won /
   Lost).
3. Sign in at `/admin/sign-in`, open `/admin/crm`, and create an API key.
4. `curl https://YOUR-APP/api/v1/me -H "Authorization: Bearer crm_..."`
5. Full endpoint reference at `/admin/crm/api-docs` and OpenAPI JSON at
   `/api/v1/openapi.json`.

The kanban board on `/admin/crm/deals` lets you move deals between stages with
the per-card stage selector. Won/lost stages auto-set the deal status and
timestamp.

## Roadmap

- M7–M9: X/Twitter, Meta, LinkedIn adapters + OAuth flows
- M10: Admin polish (usage charts, audit log)
- M11: Hardening (Sentry, token refresh jobs, CSRF, zod on every surface)
- Post-MVP: Stripe, teams, video, analytics pull-back
