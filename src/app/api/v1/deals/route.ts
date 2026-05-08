import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { DealCreate } from "@/lib/crm/validators";
import {
  authenticate,
  parseListQuery,
  requireScope,
} from "@/lib/crm/request";
import { errorResponse, Errors } from "@/lib/crm/errors";
import { listDeals } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "deals", "read");
    const q = parseListQuery(req);
    const { data, nextCursor } = await listDeals(authed.workspaceId, q);
    return NextResponse.json({ data, next_cursor: nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "deals", "write");
    const body = DealCreate.parse(await req.json());

    const [pipeline] = await db
      .select()
      .from(schema.crmPipelines)
      .where(eq(schema.crmPipelines.id, body.pipelineId));
    if (!pipeline || pipeline.workspaceId !== authed.workspaceId) {
      throw Errors.notFound("Pipeline");
    }
    const [stage] = await db
      .select()
      .from(schema.crmStages)
      .where(eq(schema.crmStages.id, body.stageId));
    if (!stage || stage.pipelineId !== pipeline.id) {
      throw Errors.badRequest("Stage does not belong to this pipeline");
    }

    const expectedCloseDate = body.expectedCloseDate
      ? new Date(body.expectedCloseDate as string)
      : null;

    const [row] = await db
      .insert(schema.crmDeals)
      .values({
        ...body,
        workspaceId: authed.workspaceId,
        value: body.value != null ? String(body.value) : undefined,
        expectedCloseDate,
      })
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "created",
      entityType: "deal",
      entityId: row.id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
