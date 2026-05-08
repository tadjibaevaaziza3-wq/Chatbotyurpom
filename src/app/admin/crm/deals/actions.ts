"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { audit } from "@/lib/crm/audit";

async function ctxOrThrow() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) throw new Error("No workspace");
  return ctx;
}

export async function createDeal(formData: FormData) {
  const ctx = await ctxOrThrow();
  const name = String(formData.get("name") ?? "").trim();
  const pipelineId = String(formData.get("pipelineId") ?? "");
  if (!name || !pipelineId) throw new Error("Name and pipeline required");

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

  const [firstStage] = await db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.pipelineId, pipeline.id))
    .orderBy(asc(schema.crmStages.position));
  if (!firstStage) throw new Error("Pipeline has no stages");

  const valueRaw = String(formData.get("value") ?? "0");
  const [row] = await db
    .insert(schema.crmDeals)
    .values({
      workspaceId: ctx.workspaceId,
      pipelineId: pipeline.id,
      stageId: firstStage.id,
      name,
      value: valueRaw || "0",
      currency: String(formData.get("currency") ?? "USD").toUpperCase(),
      contactId: String(formData.get("contactId") ?? "") || null,
      companyId: String(formData.get("companyId") ?? "") || null,
    })
    .returning();
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "created",
    entityType: "deal",
    entityId: row.id,
  });
  revalidatePath("/admin/crm/deals");
  redirect(`/admin/crm/deals/${row.id}`);
}

export async function updateDeal(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  const stageId = String(formData.get("stageId") ?? "");

  const [existing] = await db
    .select()
    .from(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.id, id),
      ),
    );
  if (!existing) throw new Error("Deal not found");

  const patch: Record<string, unknown> = {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    value: String(formData.get("value") ?? "0"),
    currency: String(formData.get("currency") ?? existing.currency).toUpperCase(),
  };

  if (stageId && stageId !== existing.stageId) {
    const [stage] = await db
      .select()
      .from(schema.crmStages)
      .where(eq(schema.crmStages.id, stageId));
    if (!stage || stage.pipelineId !== existing.pipelineId) {
      throw new Error("Invalid stage");
    }
    patch.stageId = stageId;
    if (stage.isWon) {
      patch.status = "won";
      patch.wonAt = new Date();
    } else if (stage.isLost) {
      patch.status = "lost";
      patch.lostAt = new Date();
    } else {
      patch.status = "open";
    }
  }

  await db
    .update(schema.crmDeals)
    .set(patch)
    .where(eq(schema.crmDeals.id, id));
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "updated",
    entityType: "deal",
    entityId: id,
  });
  revalidatePath(`/admin/crm/deals/${id}`);
}

export async function deleteDeal(formData: FormData) {
  const ctx = await ctxOrThrow();
  const id = String(formData.get("id"));
  await db
    .delete(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.id, id),
      ),
    );
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "deleted",
    entityType: "deal",
    entityId: id,
  });
  revalidatePath("/admin/crm/deals");
  redirect("/admin/crm/deals");
}

export async function moveDealToStage(formData: FormData) {
  const ctx = await ctxOrThrow();
  const dealId = String(formData.get("deal_id") ?? "");
  const stageId = String(formData.get("stage_id") ?? "");
  if (!dealId || !stageId) return;

  const [deal] = await db
    .select()
    .from(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.id, dealId),
      ),
    );
  if (!deal) throw new Error("Deal not found");
  const [stage] = await db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.id, stageId));
  if (!stage || stage.pipelineId !== deal.pipelineId) {
    throw new Error("Stage does not belong to this pipeline");
  }
  const patch: Record<string, unknown> = { stageId };
  if (stage.isWon) {
    patch.status = "won";
    patch.wonAt = new Date();
  } else if (stage.isLost) {
    patch.status = "lost";
    patch.lostAt = new Date();
  } else {
    patch.status = "open";
  }
  await db
    .update(schema.crmDeals)
    .set(patch)
    .where(eq(schema.crmDeals.id, dealId));
  await audit({
    workspaceId: ctx.workspaceId,
    actor: { type: "admin", id: ctx.adminId },
    action: "deal.stage_changed",
    entityType: "deal",
    entityId: dealId,
    diff: { from: deal.stageId, to: stageId },
  });
  revalidatePath("/admin/crm/deals");
}
