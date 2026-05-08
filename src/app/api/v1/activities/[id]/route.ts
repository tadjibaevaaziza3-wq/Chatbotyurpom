import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ActivityUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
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
    requireScope(authed, "activities", "read");
    const { id } = await ctx.params;
    const row = await getById(
      schema.crmActivities,
      authed.workspaceId,
      id,
      "Activity",
    );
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
    requireScope(authed, "activities", "write");
    const { id } = await ctx.params;
    await getById(schema.crmActivities, authed.workspaceId, id, "Activity");
    const body = ActivityUpdate.parse(await req.json());
    const dueAt =
      body.dueAt === undefined
        ? undefined
        : body.dueAt
          ? new Date(body.dueAt as string)
          : null;
    const patch: Record<string, unknown> = { ...body, dueAt };
    if (body.status === "completed" && !patch.completedAt) {
      patch.completedAt = new Date();
    }
    const [row] = await db
      .update(schema.crmActivities)
      .set(patch)
      .where(
        and(
          eq(schema.crmActivities.workspaceId, authed.workspaceId),
          eq(schema.crmActivities.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "activity",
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
    requireScope(authed, "activities", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmActivities, authed.workspaceId, id, "Activity");
    await db
      .delete(schema.crmActivities)
      .where(
        and(
          eq(schema.crmActivities.workspaceId, authed.workspaceId),
          eq(schema.crmActivities.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "activity",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
