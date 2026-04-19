import type { LanguageCode, Platform } from "./prompts";

export interface CourseContext {
  title: string;
  subtitle?: string | null;
  description?: string | null;
  benefits?: string[] | null;
  targetAudience?: string | null;
  brandVoice?: string | null;
  durationWeeks?: number | null;
  priceUsd?: string | null;
  enrollmentUrl?: string | null;
}

const CTA_BY_LANG: Record<LanguageCode, string> = {
  ru: "Записывайтесь сейчас",
  uz: "Hozir ro'yxatdan o'ting",
  en: "Enroll now",
};

const PLATFORM_RULES: Record<Platform, string> = {
  twitter:
    "Max 270 chars. One sharp hook, one benefit, one CTA. 1-2 hashtags.",
  instagram:
    "Hook line + 2 short paragraphs. 6-10 relevant hashtags. End with CTA + link.",
  linkedin:
    "Professional, story-driven. 4-6 short paragraphs. Lead with insight, end with CTA.",
  facebook: "Conversational hook + 2 short paragraphs. End with CTA + link.",
  telegram:
    "Telegram-channel style: bold hook, 2-4 short paragraphs, emojis allowed, end with CTA + enrollment link.",
};

export function buildPromoSystemPrompt(language: LanguageCode): string {
  return [
    `You are a senior course-launch marketer.`,
    `You write conversion-focused promo posts for an online course in ${language === "ru" ? "Russian" : language === "uz" ? "Uzbek (Latin script)" : "English"}.`,
    `Never mix languages inside one post. Output the post body only — no preface, no quotes.`,
  ].join(" ");
}

export function buildPromoUserPrompt(args: {
  course: CourseContext;
  platform: Platform;
  language: LanguageCode;
  angle?: string;
  avoidText?: string;
}): string {
  const { course, platform, language, angle, avoidText } = args;
  const parts: string[] = [];
  parts.push(`Platform rules: ${PLATFORM_RULES[platform]}`);
  parts.push(`Course title: ${course.title}`);
  if (course.subtitle) parts.push(`Tagline: ${course.subtitle}`);
  if (course.description) parts.push(`What it teaches: ${course.description}`);
  if (course.benefits?.length)
    parts.push(`Key benefits: ${course.benefits.join("; ")}`);
  if (course.targetAudience)
    parts.push(`Target audience: ${course.targetAudience}`);
  if (course.brandVoice) parts.push(`Brand voice: ${course.brandVoice}`);
  if (course.durationWeeks)
    parts.push(`Duration: ${course.durationWeeks} weeks`);
  if (course.priceUsd && Number(course.priceUsd) > 0)
    parts.push(`Price: $${course.priceUsd}`);
  if (course.enrollmentUrl)
    parts.push(`Enrollment link to include: ${course.enrollmentUrl}`);
  if (angle) parts.push(`This post's angle: ${angle}`);
  parts.push(`Default CTA phrase if you need one: "${CTA_BY_LANG[language]}"`);
  if (avoidText)
    parts.push(
      `A previous draft was rejected — do NOT repeat its hook or angle:\n${avoidText}`,
    );
  parts.push(`Write ONE post now.`);
  return parts.join("\n\n");
}

// 5-step welcome / drip sequence — content varies by step number.
export const DRIP_STEPS = 5;

export function buildDripSystemPrompt(language: LanguageCode): string {
  return [
    `You write friendly, high-trust nurture messages from a course instructor to a lead.`,
    `Language: ${language === "ru" ? "Russian" : language === "uz" ? "Uzbek (Latin)" : "English"} only.`,
    `Tone: warm, specific, never spammy. Output the message body only.`,
  ].join(" ");
}

export function buildDripUserPrompt(args: {
  course: CourseContext;
  language: LanguageCode;
  step: number;
  leadName?: string | null;
  channel: "telegram" | "email";
}): string {
  const { course, language, step, leadName, channel } = args;
  const stepGoals: Record<number, string> = {
    1: "Welcome them, thank them for signing up, briefly restate the transformation the course offers, and tell them what to expect from the next few messages.",
    2: "Share one concrete tip or insight from the course (a quick win) so they feel value immediately.",
    3: "Tell a short story or case study about someone like them who got the result they want.",
    4: "Address the most common objection (time, money, or self-doubt) honestly and reframe it.",
    5: "Final nudge: enrollment is open, scarcity is honest (limited cohort), include the enrollment link with a clear CTA.",
  };
  const parts: string[] = [];
  parts.push(`Course: ${course.title}`);
  if (course.subtitle) parts.push(`Tagline: ${course.subtitle}`);
  if (course.description) parts.push(`Course summary: ${course.description}`);
  if (course.targetAudience)
    parts.push(`Reader profile: ${course.targetAudience}`);
  parts.push(`Lead name (use sparingly): ${leadName ?? "—"}`);
  parts.push(`Delivery channel: ${channel}`);
  parts.push(`This is message ${step} of ${DRIP_STEPS}.`);
  parts.push(`Goal of this message: ${stepGoals[step] ?? stepGoals[1]}`);
  if (course.enrollmentUrl && step >= 4)
    parts.push(`Include this enrollment link plainly: ${course.enrollmentUrl}`);
  parts.push(
    channel === "telegram"
      ? `Format: short paragraphs, light emoji, no markdown headers, ≤ 700 chars.`
      : `Format: plain email body, 2-5 short paragraphs. No subject line — that is generated separately.`,
  );
  parts.push(`Write the message now.`);
  return parts.join("\n\n");
}

export function buildEmailSubject(args: {
  course: CourseContext;
  language: LanguageCode;
  step: number;
}): string {
  const { course, language, step } = args;
  const subjects: Record<LanguageCode, string[]> = {
    ru: [
      `Добро пожаловать в «${course.title}»`,
      `Быстрая победа из «${course.title}»`,
      `История ученика «${course.title}»`,
      `Главное возражение — и честный ответ`,
      `Последний шанс попасть в поток «${course.title}»`,
    ],
    uz: [
      `«${course.title}» kursiga xush kelibsiz`,
      `«${course.title}» dan tezkor maslahat`,
      `Bizning o'quvchi hikoyasi`,
      `Eng katta to'siq — va halol javob`,
      `«${course.title}» oqimiga so'nggi imkoniyat`,
    ],
    en: [
      `Welcome to ${course.title}`,
      `A quick win from ${course.title}`,
      `Student story: how they did it`,
      `The #1 objection — answered honestly`,
      `Final call: enroll in ${course.title}`,
    ],
  };
  const arr = subjects[language] ?? subjects.en;
  return arr[Math.max(0, Math.min(arr.length - 1, step - 1))];
}
