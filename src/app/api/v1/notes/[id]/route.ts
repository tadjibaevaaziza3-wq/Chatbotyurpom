import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { NoteUpdate } from "@/lib/crm/validators";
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
    requireScope(authed, "notes", "read");
    const { id } = await ctx.params;
    const row = await getById(schema.crmNotes, authed.workspaceId, id, "Note");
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
    requireScope(authed, "notes", "write");
    const { id } = await ctx.params;
    await getById(schema.crmNotes, authed.workspaceId, id, "Note");
    const body = NoteUpdate.parse(await req.json());
    const [row] = await db
      .update(schema.crmNotes)
      .set(body)
      .where(
        and(
          eq(schema.crmNotes.workspaceId, authed.workspaceId),
          eq(schema.crmNotes.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "note",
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
    requireScope(authed, "notes", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmNotes, authed.workspaceId, id, "Note");
    await db
      .delete(schema.crmNotes)
      .where(
        and(
          eq(schema.crmNotes.workspaceId, authed.workspaceId),
          eq(schema.crmNotes.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "note",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
