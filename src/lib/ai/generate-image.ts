import Replicate from "replicate";
import Anthropic from "@anthropic-ai/sdk";
import { put } from "@vercel/blob";
import { anthropicCost, replicateCost } from "@/lib/pricing";
import {
  buildImagePromptSystemPrompt,
  buildImagePromptUserPrompt,
} from "./prompts";

const IMAGE_MODEL = "black-forest-labs/flux-1.1-pro";
const DERIVE_MODEL = "claude-haiku-4-5";

const DEFAULT_DENY = [
  "nude",
  "naked",
  "gore",
  "blood",
  "weapon",
  "politic",
  "president",
  "dictator",
];

export type AspectRatio = "1:1" | "4:5" | "16:9" | "9:16";

export interface GenerateImageInput {
  userPrompt?: string;
  autoPromptFromPost?: string;
  brandVoice?: string | null;
  aspectRatio: AspectRatio;
  denyList?: string[];
}

export interface GenerateImageResult {
  url: string;
  prompt: string;
  costUsd: number;
  model: string;
}

function replicate() {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) throw new Error("REPLICATE_API_TOKEN not set");
  return new Replicate({ auth: token });
}

function anthropic() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  return new Anthropic({ apiKey });
}

async function derivePrompt(
  postText: string,
  brandVoice?: string | null,
): Promise<{ prompt: string; costUsd: number }> {
  const resp = await anthropic().messages.create({
    model: DERIVE_MODEL,
    max_tokens: 200,
    system: buildImagePromptSystemPrompt(),
    messages: [
      {
        role: "user",
        content: buildImagePromptUserPrompt(postText, brandVoice),
      },
    ],
  });
  const text = resp.content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join(" ")
    .trim();
  const costUsd = anthropicCost(
    DERIVE_MODEL,
    resp.usage.input_tokens ?? 0,
    resp.usage.output_tokens ?? 0,
  );
  return { prompt: text, costUsd };
}

function assertAllowed(prompt: string, denyList: string[]): void {
  const lower = prompt.toLowerCase();
  for (const term of denyList) {
    if (lower.includes(term)) {
      throw new Error(`prompt rejected: disallowed term "${term}"`);
    }
  }
}

export async function generateImage(
  input: GenerateImageInput,
): Promise<GenerateImageResult> {
  const deny = [...DEFAULT_DENY, ...(input.denyList ?? [])];

  let prompt = input.userPrompt?.trim();
  let derivationCost = 0;
  if (!prompt && input.autoPromptFromPost) {
    const derived = await derivePrompt(
      input.autoPromptFromPost,
      input.brandVoice,
    );
    prompt = derived.prompt;
    derivationCost = derived.costUsd;
  }
  if (!prompt) throw new Error("no prompt provided");
  assertAllowed(prompt, deny);

  const output = (await replicate().run(IMAGE_MODEL, {
    input: {
      prompt,
      aspect_ratio: input.aspectRatio,
      output_format: "jpg",
      safety_tolerance: 2,
    },
  })) as unknown;

  const tmpUrl = extractUrl(output);
  if (!tmpUrl) throw new Error("replicate returned no image URL");

  const imageBytes = await fetch(tmpUrl).then((r) => r.arrayBuffer());
  const filename = `images/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const blob = await put(filename, Buffer.from(imageBytes), {
    access: "public",
    contentType: "image/jpeg",
  });

  return {
    url: blob.url,
    prompt,
    costUsd: derivationCost + replicateCost(IMAGE_MODEL),
    model: IMAGE_MODEL,
  };
}

function extractUrl(output: unknown): string | null {
  if (typeof output === "string") return output;
  if (Array.isArray(output) && output.length) {
    const first = output[0];
    if (typeof first === "string") return first;
    if (first && typeof (first as { url?: () => string }).url === "function")
      return (first as { url: () => string }).url();
  }
  if (output && typeof (output as { url?: () => string }).url === "function")
    return (output as { url: () => string }).url();
  return null;
}

export const PLATFORM_ASPECT: Record<string, AspectRatio> = {
  telegram: "1:1",
  instagram: "4:5",
  facebook: "16:9",
  twitter: "16:9",
  linkedin: "16:9",
};
