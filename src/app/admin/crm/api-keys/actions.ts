"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { createApiKey, revokeApiKey } from "@/lib/crm/api-keys";
import { ALL_SCOPES, type CrmScope } from "@/lib/crm/scopes";

const FLASH_COOKIE = "crm_apikey_flash";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function createKey(formData: FormData) {
  const ctx = await ctxOrThrow();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");

  const requested = formData.getAll("scopes").map((s) => String(s)) as CrmScope[];
  const scopes = requested.length
    ? requested.filter((s) => ALL_SCOPES.includes(s))
    : (["*"] as CrmScope[]);

  const { plaintext } = await createApiKey({
    workspaceId: ctx.workspaceId,
    name,
    scopes,
    createdBy: ctx.adminId,
  });

  const jar = await cookies();
  jar.set(FLASH_COOKIE, plaintext, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60,
  });
  revalidatePath("/admin/crm/api-keys");
  redirect("/admin/crm/api-keys");
}

export async function revokeKey(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  const [k] = await db
    .select()
    .from(schema.crmApiKeys)
    .where(
      and(
        eq(schema.crmApiKeys.workspaceId, ctx.workspaceId),
        eq(schema.crmApiKeys.id, id),
      ),
    );
  if (!k) return;
  await revokeApiKey(id);
  revalidatePath("/admin/crm/api-keys");
}

export async function consumeFlash(): Promise<string | null> {
  const jar = await cookies();
  const v = jar.get(FLASH_COOKIE)?.value ?? null;
  if (v) jar.delete(FLASH_COOKIE);
  return v;
}
