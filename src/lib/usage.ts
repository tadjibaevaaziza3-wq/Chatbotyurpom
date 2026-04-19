import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";

export async function recordUsage(params: {
  userId: string;
  type: "text_generation" | "image_generation" | "publish" | "scrape";
  provider: "anthropic" | "replicate" | "platform" | "internal";
  inputTokens?: number;
  outputTokens?: number;
  costUsd: number;
  postId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await db.insert(schema.usageEvents).values({
    userId: params.userId,
    type: params.type,
    provider: params.provider,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
    costUsd: params.costUsd.toFixed(6),
    postId: params.postId,
    metadata: params.metadata,
  });
}

export async function debitCredits(
  userId: string,
  amountUsd: number,
): Promise<void> {
  if (amountUsd <= 0) return;
  await db
    .update(schema.users)
    .set({
      creditsRemaining: sql`${schema.users.creditsRemaining} - ${amountUsd.toFixed(4)}`,
    })
    .where(eq(schema.users.id, userId));
}

export async function hasCredits(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ credits: schema.users.creditsRemaining, plan: schema.users.plan })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (!row) return false;
  if (row.plan === "pro" || row.plan === "custom") return true;
  return Number(row.credits) > 0;
}

export async function getPricingConfig() {
  const [row] = await db.select().from(schema.pricingConfig).limit(1);
  return row;
}
