import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { detectLanguageFromTelegram } from "./i18n";
import type { User } from "grammy/types";

export async function ensureUser(tgUser: User): Promise<typeof schema.users.$inferSelect> {
  const telegramId = BigInt(tgUser.id);
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.telegramId, telegramId));
  if (existing) return existing;

  const [created] = await db
    .insert(schema.users)
    .values({
      telegramId,
      telegramUsername: tgUser.username,
      firstName: tgUser.first_name,
      languagePreference: detectLanguageFromTelegram(tgUser.language_code),
      approvalStatus: "pending",
    })
    .returning();
  return created;
}

export async function isApproved(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ s: schema.users.approvalStatus })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  return row?.s === "approved";
}
