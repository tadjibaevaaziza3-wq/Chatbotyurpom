export type Platform =
  | "telegram"
  | "instagram"
  | "facebook"
  | "twitter"
  | "linkedin";

export type LanguageCode = "ru" | "uz" | "en";

const LANG_LABEL: Record<LanguageCode, string> = {
  ru: "Russian",
  uz: "Uzbek (Latin script unless instructed otherwise)",
  en: "English",
};

const PLATFORM_RULES: Record<Platform, string> = {
  twitter:
    "Max 280 characters. 1-2 hashtags. Punchy and direct. No intro fluff.",
  instagram:
    "1-3 short paragraphs. Light use of emojis. 5-15 relevant hashtags on the last line.",
  linkedin:
    "Professional, human tone. 3-6 short paragraphs. 0-3 hashtags. No emoji spam.",
  facebook: "1-2 conversational paragraphs. Invite engagement.",
  telegram:
    "Medium length. Markdown allowed. Tasteful emojis. No hashtags necessary.",
};

export interface TextPromptInput {
  language: LanguageCode;
  platform: Platform;
  projectName: string;
  projectDescription?: string | null;
  brandVoice?: string | null;
  targetAudience?: string | null;
  websiteContext?: string | null;
  userTopic?: string;
  avoidText?: string;
}

export function buildTextSystemPrompt(language: LanguageCode): string {
  return [
    `You are a social media copywriter for a SaaS.`,
    `You write ONLY in ${LANG_LABEL[language]}. Never mix languages inside one post.`,
    `Output the post body only. No meta commentary, no prefaces, no quotes around the output.`,
  ].join(" ");
}

export function buildTextUserPrompt(input: TextPromptInput): string {
  const parts: string[] = [];
  parts.push(`Platform: ${input.platform}`);
  parts.push(`Platform rules: ${PLATFORM_RULES[input.platform]}`);
  parts.push(`Project: ${input.projectName}`);
  if (input.projectDescription)
    parts.push(`About the business: ${input.projectDescription}`);
  if (input.brandVoice) parts.push(`Brand voice: ${input.brandVoice}`);
  if (input.targetAudience)
    parts.push(`Target audience: ${input.targetAudience}`);
  if (input.websiteContext)
    parts.push(
      `Website context (use sparingly, do not copy verbatim): ${input.websiteContext.slice(0, 2000)}`,
    );
  if (input.userTopic) parts.push(`Post topic: ${input.userTopic}`);
  if (input.avoidText)
    parts.push(
      `This previous draft was rejected — do NOT repeat it or its angle:\n${input.avoidText}`,
    );
  parts.push(`Write one post now.`);
  return parts.join("\n\n");
}

export function buildImagePromptSystemPrompt(): string {
  return [
    `You turn social media post copy into a compact text-to-image prompt.`,
    `Output one line, max 60 words, visual concrete nouns and adjectives only.`,
    `No brand names, no text in the image, no celebrities, no political figures.`,
  ].join(" ");
}

export function buildImagePromptUserPrompt(
  postText: string,
  brandVoice?: string | null,
): string {
  return [
    `Post copy:\n${postText}`,
    brandVoice ? `Brand voice hint: ${brandVoice}` : "",
    `Produce the image prompt now.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// Language-ratio validation — rudimentary but catches the worst cases.
export function languageRatio(text: string, lang: LanguageCode): number {
  const stripped = text.replace(/[^\p{L}]/gu, "");
  if (stripped.length === 0) return 0;
  const cyrillic = (stripped.match(/\p{Script=Cyrillic}/gu) ?? []).length;
  const latin = (stripped.match(/\p{Script=Latin}/gu) ?? []).length;
  if (lang === "ru") return cyrillic / stripped.length;
  if (lang === "en") return latin / stripped.length;
  // Uzbek — accept either since both scripts are valid.
  return (cyrillic + latin) / stripped.length;
}
