import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { CrmScope } from "./scopes";

const PREFIX = "crm_";

export function generateApiKey(): { plaintext: string; prefix: string; hash: string } {
  const raw = randomBytes(32).toString("base64url");
  const plaintext = `${PREFIX}${raw}`;
  const prefix = plaintext.slice(0, 12);
  const hash = hashKey(plaintext);
  return { plaintext, prefix, hash };
}

export function hashKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export type VerifiedApiKey = {
  id: string;
  workspaceId: string;
  scopes: string[];
  name: string;
};

export async function verifyApiKey(
  plaintext: string,
): Promise<VerifiedApiKey | null> {
  if (!plaintext.startsWith(PREFIX)) return null;
  const hash = hashKey(plaintext);
  const [row] = await db
    .select()
    .from(schema.crmApiKeys)
    .where(
      and(
        eq(schema.crmApiKeys.keyHash, hash),
        isNull(schema.crmApiKeys.revokedAt),
      ),
    );
  if (!row) return null;
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null;

  await db
    .update(schema.crmApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(schema.crmApiKeys.id, row.id));

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    scopes: row.scopes,
    name: row.name,
  };
}

export async function createApiKey(input: {
  workspaceId: string;
  name: string;
  scopes: CrmScope[];
  createdBy?: string | null;
  expiresAt?: Date | null;
}) {
  const { plaintext, prefix, hash } = generateApiKey();
  const [row] = await db
    .insert(schema.crmApiKeys)
    .values({
      workspaceId: input.workspaceId,
      name: input.name,
      scopes: input.scopes,
      keyPrefix: prefix,
      keyHash: hash,
      createdBy: input.createdBy ?? null,
      expiresAt: input.expiresAt ?? null,
    })
    .returning();
  return { record: row, plaintext };
}

export async function revokeApiKey(id: string) {
  await db
    .update(schema.crmApiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(schema.crmApiKeys.id, id));
}
