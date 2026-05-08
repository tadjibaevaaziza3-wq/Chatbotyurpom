import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { StageUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { getStage } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "stages", "read");
    const { id } = await ctx.params;
    const { stage } = await getStage(authed.workspaceId, id);
    return NextResponse.json({ data: stage });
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
    requireScope(authed, "stages", "write");
    const { id } = await ctx.params;
    await getStage(authed.workspaceId, id);
    const body = StageUpdate.parse(await req.json());
    const [row] = await db
      .update(schema.crmStages)
      .set({
        ...body,
        probability:
          body.probability != null ? body.probability.toString() : undefined,
      })
      .where(eq(schema.crmStages.id, id))
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "stage",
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
    requireScope(authed, "stages", "delete");
    const { id } = await ctx.params;
    await getStage(authed.workspaceId, id);
    await db.delete(schema.crmStages).where(eq(schema.crmStages.id, id));
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "stage",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
