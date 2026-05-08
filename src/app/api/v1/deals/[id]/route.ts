import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { DealUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse, Errors } from "@/lib/crm/errors";
import { getById } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "deals", "read");
    const { id } = await ctx.params;
    const row = await getById(schema.crmDeals, authed.workspaceId, id, "Deal");
    return NextResponse.json({ data: row });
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
    requireScope(authed, "deals", "write");
    const { id } = await ctx.params;
    const existing = await getById(
      schema.crmDeals,
      authed.workspaceId,
      id,
      "Deal",
    );
    const body = DealUpdate.parse(await req.json());

    if (body.stageId) {
      const [stage] = await db
        .select()
        .from(schema.crmStages)
        .where(eq(schema.crmStages.id, body.stageId));
      const targetPipeline = body.pipelineId ?? existing.pipelineId;
      if (!stage || stage.pipelineId !== targetPipeline) {
        throw Errors.badRequest("Stage does not belong to this pipeline");
      }
    }

    const expectedCloseDate =
      body.expectedCloseDate === undefined
        ? undefined
        : body.expectedCloseDate
          ? new Date(body.expectedCloseDate as string)
          : null;

    const patch: Record<string, unknown> = {
      ...body,
      value: body.value != null ? String(body.value) : undefined,
      expectedCloseDate,
    };
    if (body.status === "won" && !existing.wonAt) patch.wonAt = new Date();
    if (body.status === "lost" && !existing.lostAt) patch.lostAt = new Date();
    if (body.status === "open") {
      patch.wonAt = null;
      patch.lostAt = null;
    }

    const [row] = await db
      .update(schema.crmDeals)
      .set(patch)
      .where(
        and(
          eq(schema.crmDeals.workspaceId, authed.workspaceId),
          eq(schema.crmDeals.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "deal",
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
    requireScope(authed, "deals", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmDeals, authed.workspaceId, id, "Deal");
    await db
      .delete(schema.crmDeals)
      .where(
        and(
          eq(schema.crmDeals.workspaceId, authed.workspaceId),
          eq(schema.crmDeals.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "deal",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
