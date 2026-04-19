import Anthropic from "@anthropic-ai/sdk";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import { Resend } from "resend";
import { db, schema } from "@/db/client";
import { inngest } from "../client";
import { generateImage, PLATFORM_ASPECT } from "@/lib/ai/generate-image";
import { anthropicCost } from "@/lib/pricing";
import {
  buildDripSystemPrompt,
  buildDripUserPrompt,
  buildEmailSubject,
  buildPromoSystemPrompt,
  buildPromoUserPrompt,
  DRIP_STEPS,
  type CourseContext,
} from "@/lib/ai/marketing-prompts";
import type { LanguageCode, Platform } from "@/lib/ai/prompts";

const TEXT_MODEL = "claude-sonnet-4-5";

const DRIP_DELAYS_HOURS = [0, 24, 48, 72, 96]; // step 1..5

function anthropic() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  return new Anthropic({ apiKey });
}

function courseToContext(c: typeof schema.courses.$inferSelect): CourseContext {
  return {
    title: c.title,
    subtitle: c.subtitle,
    description: c.description,
    benefits: c.benefits ?? [],
    targetAudience: c.targetAudience,
    brandVoice: c.brandVoice,
    durationWeeks: c.durationWeeks,
    priceUsd: c.priceUsd,
    enrollmentUrl: c.enrollmentUrl,
  };
}

function collectText(resp: Anthropic.Messages.Message): string {
  return resp.content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

async function generateDripText(args: {
  course: CourseContext;
  language: LanguageCode;
  step: number;
  leadName?: string | null;
  channel: "telegram" | "email";
}) {
  const client = anthropic();
  const resp = await client.messages.create({
    model: TEXT_MODEL,
    max_tokens: 700,
    system: buildDripSystemPrompt(args.language),
    messages: [{ role: "user", content: buildDripUserPrompt(args) }],
  });
  return {
    text: collectText(resp),
    inputTokens: resp.usage.input_tokens ?? 0,
    outputTokens: resp.usage.output_tokens ?? 0,
    costUsd: anthropicCost(
      TEXT_MODEL,
      resp.usage.input_tokens ?? 0,
      resp.usage.output_tokens ?? 0,
    ),
  };
}

async function generatePromoText(args: {
  course: CourseContext;
  platform: Platform;
  language: LanguageCode;
  angle?: string;
}) {
  const client = anthropic();
  const resp = await client.messages.create({
    model: TEXT_MODEL,
    max_tokens: 900,
    system: buildPromoSystemPrompt(args.language),
    messages: [{ role: "user", content: buildPromoUserPrompt(args) }],
  });
  return {
    text: collectText(resp),
    inputTokens: resp.usage.input_tokens ?? 0,
    outputTokens: resp.usage.output_tokens ?? 0,
    costUsd: anthropicCost(
      TEXT_MODEL,
      resp.usage.input_tokens ?? 0,
      resp.usage.output_tokens ?? 0,
    ),
  };
}

// ----------------------------------------------------------------------------
// 1. New lead → schedule drip + send welcome
// ----------------------------------------------------------------------------
export const onLeadCaptured = inngest.createFunction(
  { id: "marketing-lead-captured", retries: 2 },
  { event: "marketing/lead.captured" },
  async ({ event, step }) => {
    const { leadId } = event.data;

    const ctx = await step.run("load", async () => {
      const [lead] = await db
        .select()
        .from(schema.leads)
        .where(eq(schema.leads.id, leadId));
      if (!lead) throw new Error(`lead ${leadId} not found`);
      const [course] = await db
        .select()
        .from(schema.courses)
        .where(eq(schema.courses.id, lead.courseId));
      if (!course) throw new Error(`course ${lead.courseId} not found`);
      return { lead, course };
    });

    // Schedule first drip immediately + persist next time
    await step.run("schedule-first-drip", async () => {
      const next = new Date(Date.now() + DRIP_DELAYS_HOURS[0] * 3600 * 1000);
      await db
        .update(schema.leads)
        .set({ dripStep: 0, nextDripAt: next, status: "contacted" })
        .where(eq(schema.leads.id, leadId));
    });

    return { leadId, ok: true };
  },
);

// ----------------------------------------------------------------------------
// 2. Cron tick: process leads whose nextDripAt has arrived
// ----------------------------------------------------------------------------
export const dripTick = inngest.createFunction(
  { id: "marketing-drip-tick", retries: 1 },
  { cron: "*/5 * * * *" },
  async ({ step }) => {
    const due = await step.run("find-due-drip", async () => {
      return db
        .select()
        .from(schema.leads)
        .where(
          and(
            isNotNull(schema.leads.nextDripAt),
            lte(schema.leads.nextDripAt, new Date()),
            sql`${schema.leads.dripStep} < ${DRIP_STEPS}`,
            sql`${schema.leads.status} not in ('enrolled','lost')`,
          ),
        )
        .limit(25);
    });

    for (const lead of due) {
      await step.run(`drip-${lead.id}`, async () => {
        await sendNextDrip(lead.id);
      });
    }
    return { processed: due.length };
  },
);

async function sendNextDrip(leadId: string): Promise<void> {
  const [lead] = await db
    .select()
    .from(schema.leads)
    .where(eq(schema.leads.id, leadId));
  if (!lead) return;
  const [course] = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.id, lead.courseId));
  if (!course) return;

  const nextStep = lead.dripStep + 1;
  if (nextStep > DRIP_STEPS) return;

  const channel: "telegram" | "email" = lead.telegramId ? "telegram" : "email";
  const language = lead.language as LanguageCode;
  const courseCtx = courseToContext(course);

  const out = await generateDripText({
    course: courseCtx,
    language,
    step: nextStep,
    leadName: lead.name,
    channel,
  });

  let subject: string | null = null;
  let delivered = false;
  if (channel === "telegram" && lead.telegramId) {
    try {
      const { getBot } = await import("@/bot");
      await getBot().api.sendMessage(Number(lead.telegramId), out.text);
      delivered = true;
    } catch {
      delivered = false;
    }
  } else if (channel === "email" && lead.email) {
    subject = buildEmailSubject({
      course: courseCtx,
      language,
      step: nextStep,
    });
    delivered = await sendEmail({
      to: lead.email,
      subject,
      body: out.text,
    });
  }

  await db.insert(schema.leadMessages).values({
    leadId: lead.id,
    channel,
    direction: "outbound",
    subject,
    body: out.text,
    aiGenerated: true,
    metadata: {
      step: nextStep,
      delivered,
      costUsd: out.costUsd,
      inputTokens: out.inputTokens,
      outputTokens: out.outputTokens,
    },
  });

  const isFinal = nextStep >= DRIP_STEPS;
  const nextAt = isFinal
    ? null
    : new Date(Date.now() + DRIP_DELAYS_HOURS[nextStep] * 3600 * 1000);

  await db
    .update(schema.leads)
    .set({
      dripStep: nextStep,
      nextDripAt: nextAt,
      status: isFinal ? "qualified" : lead.status,
    })
    .where(eq(schema.leads.id, lead.id));
}

async function sendEmail(args: {
  to: string;
  subject: string;
  body: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;
  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from,
      to: args.to,
      subject: args.subject,
      text: args.body,
    });
    return true;
  } catch {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 3. Promo generator: create N posts (draft) for a course across platforms
// ----------------------------------------------------------------------------
export const generatePromoCampaign = inngest.createFunction(
  { id: "marketing-generate-promo", retries: 1 },
  { event: "marketing/promo.generate" },
  async ({ event, step }) => {
    const {
      courseId,
      platforms = ["telegram", "instagram", "twitter"],
      languages = ["ru", "uz", "en"],
      angle,
    } = event.data;

    const course = await step.run("load-course", async () => {
      const [c] = await db
        .select()
        .from(schema.courses)
        .where(eq(schema.courses.id, courseId));
      if (!c) throw new Error("course not found");
      return c;
    });

    const courseCtx = courseToContext(course);
    const created: string[] = [];

    for (const language of languages) {
      for (const platform of platforms) {
        const text = await step.run(
          `text-${language}-${platform}`,
          async () => {
            return generatePromoText({
              course: courseCtx,
              platform: platform as Platform,
              language: language as LanguageCode,
              angle,
            });
          },
        );

        const image = await step.run(
          `image-${language}-${platform}`,
          async () => {
            const aspect = PLATFORM_ASPECT[platform] ?? "1:1";
            try {
              return await generateImage({
                autoPromptFromPost: text.text,
                brandVoice: course.brandVoice,
                aspectRatio: aspect,
              });
            } catch {
              return null;
            }
          },
        );

        const inserted = await step.run(
          `persist-${language}-${platform}`,
          async () => {
            const [row] = await db
              .insert(schema.marketingAssets)
              .values({
                courseId: course.id,
                platform: platform as
                  | "telegram"
                  | "instagram"
                  | "facebook"
                  | "twitter"
                  | "linkedin",
                language: language as LanguageCode,
                text: text.text,
                imageUrl: image?.url,
                imagePrompt: image?.prompt,
                angle,
                status: "ready",
                metadata: {
                  costUsd: text.costUsd,
                  inputTokens: text.inputTokens,
                  outputTokens: text.outputTokens,
                  imageCostUsd: image?.costUsd ?? 0,
                },
              })
              .returning();
            return row;
          },
        );
        created.push(inserted.id);
      }
    }

    return { courseId, created };
  },
);
