"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { auth } from "@/lib/auth";
import { WORKSPACE_COOKIE } from "@/lib/crm/workspace-context";

async function requireAdmin() {
  const session = await auth();
  const adminId = (session?.user as unknown as { adminId?: string })?.adminId;
  const role = (session?.user as unknown as { role?: string })?.role ?? "admin";
  if (!adminId) throw new Error("Not authenticated");
  return { adminId, isSuperAdmin: role === "super_admin" };
}

export async function setWorkspace(formData: FormData) {
  const id = String(formData.get("workspace_id") ?? "");
  if (!id) return;
  const jar = await cookies();
  jar.set(WORKSPACE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  revalidatePath("/admin/crm");
  redirect("/admin/crm");
}

export async function createWorkspace(formData: FormData) {
  const { adminId } = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");
  if (!name || !slug) throw new Error("Name and slug are required");

  const [ws] = await db
    .insert(schema.workspaces)
    .values({ name, slug })
    .returning();

  await db.insert(schema.workspaceMembers).values({
    workspaceId: ws.id,
    adminId,
    role: "owner",
  });

  await db.insert(schema.crmPipelines).values({
    workspaceId: ws.id,
    name: "Sales",
    isDefault: true,
  });
  const [pipeline] = await db
    .select()
    .from(schema.crmPipelines)
    .where(eq(schema.crmPipelines.workspaceId, ws.id));
  if (pipeline) {
    const stages = [
      { name: "Lead", probability: "0.10", isWon: false, isLost: false },
      { name: "Qualified", probability: "0.30", isWon: false, isLost: false },
      { name: "Proposal", probability: "0.50", isWon: false, isLost: false },
      { name: "Negotiation", probability: "0.75", isWon: false, isLost: false },
      { name: "Won", probability: "1.00", isWon: true, isLost: false },
      { name: "Lost", probability: "0.00", isWon: false, isLost: true },
    ];
    await db.insert(schema.crmStages).values(
      stages.map((s, i) => ({
        pipelineId: pipeline.id,
        name: s.name,
        position: i,
        probability: s.probability,
        isWon: s.isWon,
        isLost: s.isLost,
      })),
    );
  }

  const jar = await cookies();
  jar.set(WORKSPACE_COOKIE, ws.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  revalidatePath("/admin/crm");
  redirect("/admin/crm");
}

export async function moveDealStage(formData: FormData) {
  const { adminId } = await requireAdmin();
  const dealId = String(formData.get("deal_id") ?? "");
  const stageId = String(formData.get("stage_id") ?? "");
  if (!dealId || !stageId) return;

  const [deal] = await db
    .select()
    .from(schema.crmDeals)
    .where(eq(schema.crmDeals.id, dealId));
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

  await db.insert(schema.crmAuditLog).values({
    workspaceId: deal.workspaceId,
    actorType: "admin",
    actorId: adminId,
    action: "deal.stage_changed",
    entityType: "deal",
    entityId: dealId,
    diff: { from: deal.stageId, to: stageId },
  });

  revalidatePath("/admin/crm/deals");
}
