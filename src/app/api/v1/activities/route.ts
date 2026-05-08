import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db/client";
import { ActivityCreate } from "@/lib/crm/validators";
import {
  authenticate,
  parseListQuery,
  requireScope,
} from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { listActivities } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "activities", "read");
    const q = parseListQuery(req);
    const { data, nextCursor } = await listActivities(authed.workspaceId, q);
    return NextResponse.json({ data, next_cursor: nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "activities", "write");
    const body = ActivityCreate.parse(await req.json());
    const dueAt = body.dueAt ? new Date(body.dueAt as string) : null;
    const [row] = await db
      .insert(schema.crmActivities)
      .values({ ...body, workspaceId: authed.workspaceId, dueAt })
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "created",
      entityType: "activity",
      entityId: row.id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
