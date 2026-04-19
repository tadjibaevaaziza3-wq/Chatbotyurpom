import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export interface BotState {
  flow?:
    | "newproject"
    | "newpost"
    | "edit_image_prompt"
    | "schedule_pick_datetime"
    | "enroll"
    | null;
  step?: string;
  projectDraft?: {
    name?: string;
    description?: string;
    websiteUrl?: string;
    brandVoice?: string;
    targetAudience?: string;
    defaultLanguage?: "ru" | "uz" | "en";
  };
  postDraft?: {
    projectId?: string;
    platform?: string;
    language?: "ru" | "uz" | "en";
    topic?: string;
    postId?: string;
  };
  enrollDraft?: {
    courseId?: string;
    name?: string;
    email?: string;
  };
}

export async function getState(telegramId: bigint): Promise<BotState> {
  const [row] = await db
    .select()
    .from(schema.botSessions)
    .where(eq(schema.botSessions.telegramId, telegramId));
  return (row?.state as BotState | undefined) ?? {};
}

export async function setState(
  telegramId: bigint,
  state: BotState,
): Promise<void> {
  await db
    .insert(schema.botSessions)
    .values({ telegramId, state })
    .onConflictDoUpdate({
      target: schema.botSessions.telegramId,
      set: { state, updatedAt: new Date() },
    });
}

export async function clearState(telegramId: bigint): Promise<void> {
  await setState(telegramId, {});
}
