"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { audit } from "@/lib/crm/audit";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function createCompany(formData: FormData) {
  const ctx = await ctxOrThrow();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");
  const [row] = await db
    .insert(schema.crmCompanies)
    .values({
      workspaceId: ctx.workspaceId,
      name,
      domain: String(formData.get("domain") ?? "").trim() || null,
      industry: String(formData.get("industry") ?? "").trim() || null,
      website: String(formData.get("website") ?? "").trim() || null,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "company",
    entityId: row.id,
  });
  revalidatePath("/admin/crm/companies");
  redirect(`/admin/crm/companies/${row.id}`);
}

export async function updateCompany(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  const patch: Record<string, unknown> = {
    name: String(formData.get("name") ?? "").trim(),
    domain: String(formData.get("domain") ?? "").trim() || null,
    industry: String(formData.get("industry") ?? "").trim() || null,
    website: String(formData.get("website") ?? "").trim() || null,
    description:
      String(formData.get("description") ?? "").trim() || null,
  };
  await db
    .update(schema.crmCompanies)
    .set(patch)
    .where(
      and(
        eq(schema.crmCompanies.workspaceId, ctx.workspaceId),
        eq(schema.crmCompanies.id, id),
      ),
    );
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "updated",
    entityType: "company",
    entityId: id,
  });
  revalidatePath(`/admin/crm/companies/${id}`);
}

export async function deleteCompany(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  await db
    .delete(schema.crmCompanies)
    .where(
      and(
        eq(schema.crmCompanies.workspaceId, ctx.workspaceId),
        eq(schema.crmCompanies.id, id),
      ),
    );
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "deleted",
    entityType: "company",
    entityId: id,
  });
  revalidatePath("/admin/crm/companies");
  redirect("/admin/crm/companies");
}
