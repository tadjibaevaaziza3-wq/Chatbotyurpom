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

export async function createContact(formData: FormData) {
  const ctx = await ctxOrThrow();
  const firstName = String(formData.get("firstName") ?? "").trim() || null;
  const lastName = String(formData.get("lastName") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;

  if (!firstName && !lastName && !email && !phone) {
    throw new Error("Provide at least one field");
  }

  const [row] = await db
    .insert(schema.crmContacts)
    .values({
      workspaceId: ctx.workspaceId,
      firstName,
      lastName,
      email,
      phone,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "contact",
    entityId: row.id,
  });
  revalidatePath("/admin/crm/contacts");
  redirect(`/admin/crm/contacts/${row.id}`);
}

export async function updateContact(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  const patch: Record<string, unknown> = {
    firstName: String(formData.get("firstName") ?? "").trim() || null,
    lastName: String(formData.get("lastName") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    jobTitle: String(formData.get("jobTitle") ?? "").trim() || null,
    status: String(formData.get("status") ?? "lead"),
  };
  await db
    .update(schema.crmContacts)
    .set(patch)
    .where(
      and(
        eq(schema.crmContacts.workspaceId, ctx.workspaceId),
        eq(schema.crmContacts.id, id),
      ),
    );
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "updated",
    entityType: "contact",
    entityId: id,
  });
  revalidatePath(`/admin/crm/contacts/${id}`);
}

export async function deleteContact(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  await db
    .delete(schema.crmContacts)
    .where(
      and(
        eq(schema.crmContacts.workspaceId, ctx.workspaceId),
        eq(schema.crmContacts.id, id),
      ),
    );
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "deleted",
    entityType: "contact",
    entityId: id,
  });
  revalidatePath("/admin/crm/contacts");
  redirect("/admin/crm/contacts");
}

export async function addNote(formData: FormData) {
  const ctx = await ctxOrThrow();
  const body = String(formData.get("body") ?? "").trim();
  const contactId = String(formData.get("contactId") ?? "") || null;
  const dealId = String(formData.get("dealId") ?? "") || null;
  const companyId = String(formData.get("companyId") ?? "") || null;
  if (!body) return;
  const [row] = await db
    .insert(schema.crmNotes)
    .values({
      workspaceId: ctx.workspaceId,
      body,
      contactId,
      dealId,
      companyId,
      createdBy: ctx.adminId,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "note",
    entityId: row.id,
  });
  if (contactId) revalidatePath(`/admin/crm/contacts/${contactId}`);
  if (dealId) revalidatePath(`/admin/crm/deals/${dealId}`);
  if (companyId) revalidatePath(`/admin/crm/companies/${companyId}`);
}
