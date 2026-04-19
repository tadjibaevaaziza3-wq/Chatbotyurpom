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
- **Course marketing automation** — publish courses at `/courses/[slug]`,
  capture leads via the landing form or Telegram `/courses` → `/enroll`, and
  the marketing agent automatically runs a 5-step welcome + nurture sequence
  (Telegram or email via Resend). Admins can launch a multi-platform promo
  campaign from `/admin/courses/[id]` — one click generates post + image
  variants for every platform × language combo and saves them as
  `marketing_assets` for review before publish.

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

## Course marketing automation — how it works

1. **Seed a course** — `pnpm db:seed` creates the flagship `Vibecoding 101`
   course. Add more via SQL or by extending `src/db/seed.ts`.
2. **Share the landing** — `/courses/vibecoding-101` is a public,
   conversion-oriented page with outline, benefits, and a lead form. UTM
   params (`utm_source`, `utm_medium`, `utm_campaign`) are captured.
3. **Lead capture** — the form POSTs to `/api/leads`, which dedups by
   email/course, writes a row, and fires `marketing/lead.captured`.
4. **Drip sequence** — the Inngest function `marketing-lead-captured` queues
   the lead, and `marketing-drip-tick` (runs every 5 minutes) generates and
   sends the next step (1 → 5) via Telegram if linked, otherwise Resend.
   Each message is persisted to `lead_messages`, visible at
   `/admin/leads/[id]`.
5. **Promo campaigns** — from `/admin/courses/[id]`, click *Generate campaign*.
   The `marketing/promo.generate` Inngest function produces one post + image
   for every selected platform × language combo using Claude Sonnet 4.5 and
   Flux 1.1 Pro. Assets are saved as `marketing_assets` for manual review
   before publishing.
6. **Telegram funnel** — users can browse `/courses` inside the bot, tap a
   card, and complete a 2-step enrollment wizard (`name` → `email`). The
   conversation state lives in `bot_sessions`.

## Roadmap

- M7–M9: X/Twitter, Meta, LinkedIn adapters + OAuth flows
- M10: Admin polish (usage charts, audit log)
- M11: Hardening (Sentry, token refresh jobs, CSRF, zod on every surface)
- Post-MVP: Stripe, teams, video, analytics pull-back
