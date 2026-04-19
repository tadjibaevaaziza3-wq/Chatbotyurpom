import Anthropic from "@anthropic-ai/sdk";
import { anthropicCost } from "@/lib/pricing";
import {
  buildTextSystemPrompt,
  buildTextUserPrompt,
  languageRatio,
  type LanguageCode,
  type Platform,
} from "./prompts";

const MODEL = "claude-sonnet-4-5";
const MIN_RATIO = 0.9;

export interface GenerateTextInput {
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

export interface GenerateTextResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  model: string;
  retried: boolean;
}

function client() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  return new Anthropic({ apiKey });
}

export async function generateText(
  input: GenerateTextInput,
): Promise<GenerateTextResult> {
  const anthropic = client();
  const system = buildTextSystemPrompt(input.language);
  const user = buildTextUserPrompt(input);

  const call = async () =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system,
      messages: [{ role: "user", content: user }],
    });

  let resp = await call();
  let text = collectText(resp);
  let retried = false;

  if (languageRatio(text, input.language) < MIN_RATIO) {
    retried = true;
    resp = await call();
    text = collectText(resp);
  }

  const inputTokens = resp.usage.input_tokens ?? 0;
  const outputTokens = resp.usage.output_tokens ?? 0;
  const costUsd = anthropicCost(MODEL, inputTokens, outputTokens);

  return { text, inputTokens, outputTokens, costUsd, model: MODEL, retried };
}

function collectText(
  resp: Anthropic.Messages.Message,
): string {
  return resp.content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
