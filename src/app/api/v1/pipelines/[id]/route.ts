import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { PipelineUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { getById, listStagesForPipeline } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "pipelines", "read");
    const { id } = await ctx.params;
    const row = await getById(
      schema.crmPipelines,
      authed.workspaceId,
      id,
      "Pipeline",
    );
    const stages = await listStagesForPipeline(id);
    return NextResponse.json({ data: { ...row, stages } });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "pipelines", "write");
    const { id } = await ctx.params;
    await getById(schema.crmPipelines, authed.workspaceId, id, "Pipeline");
    const body = PipelineUpdate.parse(await req.json());

    if (body.isDefault) {
      await db
        .update(schema.crmPipelines)
        .set({ isDefault: false })
        .where(
          and(
            eq(schema.crmPipelines.workspaceId, authed.workspaceId),
            eq(schema.crmPipelines.isDefault, true),
          ),
        );
    }

    const [row] = await db
      .update(schema.crmPipelines)
      .set(body)
      .where(
        and(
          eq(schema.crmPipelines.workspaceId, authed.workspaceId),
          eq(schema.crmPipelines.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "pipeline",
      entityId: id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "pipelines", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmPipelines, authed.workspaceId, id, "Pipeline");
    await db
      .delete(schema.crmPipelines)
      .where(
        and(
          eq(schema.crmPipelines.workspaceId, authed.workspaceId),
          eq(schema.crmPipelines.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "pipeline",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
