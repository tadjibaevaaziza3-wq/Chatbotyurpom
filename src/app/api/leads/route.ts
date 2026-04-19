import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { db, schema } from "@/db/client";
import { inngest } from "@/inngest/client";

const Schema = z.object({
  courseId: z.string().optional(),
  courseSlug: z.string().optional(),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  telegramUsername: z.string().trim().max(80).optional(),
  language: z.enum(["ru", "uz", "en"]).default("ru"),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(120).optional(),
  referrer: z.string().max(500).optional(),
  source: z
    .enum(["landing", "telegram", "referral", "social", "manual"])
    .default("landing"),
});

let limiter: Ratelimit | null = null;
function getLimiter(): Ratelimit | null {
  if (limiter) return limiter;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  limiter = new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    prefix: "rl:leads",
  });
  return limiter;
}

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "anon";
    const rl = getLimiter();
    if (rl) {
      const { success } = await rl.limit(ip);
      if (!success)
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429 },
        );
    }

    const json = await req.json().catch(() => null);
    const parsed = Schema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const body = parsed.data;

    if (!body.email && !body.phone && !body.telegramUsername) {
      return NextResponse.json(
        { error: "Укажите email, телефон или Telegram" },
        { status: 400 },
      );
    }

    const course = await findCourse(body.courseId, body.courseSlug);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (course.status !== "published") {
      return NextResponse.json(
        { error: "Course not open for enrollment" },
        { status: 400 },
      );
    }

    // Dedup: same course + same email → reuse existing
    let leadId: string | null = null;
    if (body.email) {
      const [existing] = await db
        .select()
        .from(schema.leads)
        .where(
          and(
            eq(schema.leads.courseId, course.id),
            eq(schema.leads.email, body.email),
          ),
        )
        .limit(1);
      if (existing) leadId = existing.id;
    }

    if (!leadId) {
      const [row] = await db
        .insert(schema.leads)
        .values({
          courseId: course.id,
          name: body.name,
          email: body.email,
          phone: body.phone,
          telegramUsername: body.telegramUsername?.replace(/^@/, ""),
          language: body.language,
          source: body.source,
          utmSource: body.utmSource,
          utmMedium: body.utmMedium,
          utmCampaign: body.utmCampaign,
          referrer: body.referrer,
        })
        .returning();
      leadId = row.id;
    }

    await inngest.send({
      name: "marketing/lead.captured",
      data: { leadId },
    });

    return NextResponse.json({ ok: true, leadId });
  } catch (err) {
    console.error("[leads] error", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

async function findCourse(id?: string, slug?: string) {
  if (id) {
    const [c] = await db
      .select()
      .from(schema.courses)
      .where(eq(schema.courses.id, id));
    if (c) return c;
  }
  if (slug) {
    const [c] = await db
      .select()
      .from(schema.courses)
      .where(eq(schema.courses.slug, slug));
    if (c) return c;
  }
  return null;
}
