"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function createPipeline(formData: FormData) {
  const ctx = await ctxOrThrow();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");
  await db.insert(schema.crmPipelines).values({
    workspaceId: ctx.workspaceId,
    name,
  });
  revalidatePath("/admin/crm/pipelines");
}

export async function addStage(formData: FormData) {
  const ctx = await ctxOrThrow();
  const pipelineId = String(formData.get("pipelineId"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");

  const [pipeline] = await db
    .select()
    .from(schema.crmPipelines)
    .where(
      and(
        eq(schema.crmPipelines.workspaceId, ctx.workspaceId),
        eq(schema.crmPipelines.id, pipelineId),
      ),
    );
  if (!pipeline) throw new Error("Pipeline not found");

  const stages = await db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.pipelineId, pipelineId));
  const nextPos = stages.length;

  await db.insert(schema.crmStages).values({
    pipelineId,
    name,
    position: nextPos,
  });
  revalidatePath("/admin/crm/pipelines");
}

export async function deleteStage(formData: FormData) {
  await ctxOrThrow();
  const id = String(formData.get("id"));
  await db.delete(schema.crmStages).where(eq(schema.crmStages.id, id));
  revalidatePath("/admin/crm/pipelines");
}

export async function setDefaultPipeline(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  await db
    .update(schema.crmPipelines)
    .set({ isDefault: false })
    .where(eq(schema.crmPipelines.workspaceId, ctx.workspaceId));
  await db
    .update(schema.crmPipelines)
    .set({ isDefault: true })
    .where(
      and(
        eq(schema.crmPipelines.workspaceId, ctx.workspaceId),
        eq(schema.crmPipelines.id, id),
      ),
    );
  revalidatePath("/admin/crm/pipelines");
}
