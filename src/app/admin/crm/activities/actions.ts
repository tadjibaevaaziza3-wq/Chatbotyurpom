"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { audit } from "@/lib/crm/audit";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function logActivity(formData: FormData) {
  const ctx = await ctxOrThrow();
  const subject = String(formData.get("subject") ?? "").trim();
  if (!subject) throw new Error("Subject required");
  const due = String(formData.get("dueAt") ?? "").trim();
  const [row] = await db
    .insert(schema.crmActivities)
    .values({
      workspaceId: ctx.workspaceId,
      type: String(formData.get("type") ?? "other") as
        | "call"
        | "email"
        | "meeting"
        | "sms"
        | "task"
        | "other",
      subject,
      description: String(formData.get("description") ?? "") || null,
      ownerId: ctx.adminId,
      dueAt: due ? new Date(due) : null,
      contactId: String(formData.get("contactId") ?? "") || null,
      dealId: String(formData.get("dealId") ?? "") || null,
      companyId: String(formData.get("companyId") ?? "") || null,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "activity",
    entityId: row.id,
  });
  revalidatePath("/admin/crm/activities");
}
