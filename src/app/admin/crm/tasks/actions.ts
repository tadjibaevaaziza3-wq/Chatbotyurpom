"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { audit } from "@/lib/crm/audit";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function createTask(formData: FormData) {
  const ctx = await ctxOrThrow();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) throw new Error("Title required");
  const dueRaw = String(formData.get("dueAt") ?? "").trim();
  const [row] = await db
    .insert(schema.crmTasks)
    .values({
      workspaceId: ctx.workspaceId,
      title,
      priority: String(formData.get("priority") ?? "normal") as
        | "low"
        | "normal"
        | "high"
        | "urgent",
      dueAt: dueRaw ? new Date(dueRaw) : null,
      assigneeId: ctx.adminId,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "task",
    entityId: row.id,
  });
  revalidatePath("/admin/crm/tasks");
}

export async function toggleTask(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  const [task] = await db
    .select()
    .from(schema.crmTasks)
    .where(
      and(
        eq(schema.crmTasks.workspaceId, ctx.workspaceId),
        eq(schema.crmTasks.id, id),
      ),
    );
  if (!task) return;
  const done = task.status === "done";
  await db
    .update(schema.crmTasks)
    .set({
      status: done ? "open" : "done",
      completedAt: done ? null : new Date(),
    })
    .where(eq(schema.crmTasks.id, id));
  revalidatePath("/admin/crm/tasks");
}
