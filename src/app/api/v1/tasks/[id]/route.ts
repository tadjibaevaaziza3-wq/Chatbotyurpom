import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { TaskUpdate } from "@/lib/crm/validators";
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
    requireScope(authed, "tasks", "read");
    const { id } = await ctx.params;
    const row = await getById(schema.crmTasks, authed.workspaceId, id, "Task");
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
    requireScope(authed, "tasks", "write");
    const { id } = await ctx.params;
    await getById(schema.crmTasks, authed.workspaceId, id, "Task");
    const body = TaskUpdate.parse(await req.json());
    const dueAt =
      body.dueAt === undefined
        ? undefined
        : body.dueAt
          ? new Date(body.dueAt as string)
          : null;
    const patch: Record<string, unknown> = { ...body, dueAt };
    if (body.status === "done" && !patch.completedAt) {
      patch.completedAt = new Date();
    }
    if (body.status === "open") patch.completedAt = null;
    const [row] = await db
      .update(schema.crmTasks)
      .set(patch)
      .where(
        and(
          eq(schema.crmTasks.workspaceId, authed.workspaceId),
          eq(schema.crmTasks.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "task",
      entityId: id,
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
    requireScope(authed, "tasks", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmTasks, authed.workspaceId, id, "Task");
    await db
      .delete(schema.crmTasks)
      .where(
        and(
          eq(schema.crmTasks.workspaceId, authed.workspaceId),
          eq(schema.crmTasks.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "task",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
