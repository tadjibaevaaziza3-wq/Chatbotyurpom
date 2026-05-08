import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ContactUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { getById } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "contacts", "read");
    const { id } = await ctx.params;
    const row = await getById(schema.crmContacts, authed.workspaceId, id, "Contact");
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
    requireScope(authed, "contacts", "write");
    const { id } = await ctx.params;
    await getById(schema.crmContacts, authed.workspaceId, id, "Contact");
    const body = ContactUpdate.parse(await req.json());
    const [row] = await db
      .update(schema.crmContacts)
      .set(body)
      .where(
        and(
          eq(schema.crmContacts.workspaceId, authed.workspaceId),
          eq(schema.crmContacts.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "contact",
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
    requireScope(authed, "contacts", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmContacts, authed.workspaceId, id, "Contact");
    await db
      .delete(schema.crmContacts)
      .where(
        and(
          eq(schema.crmContacts.workspaceId, authed.workspaceId),
          eq(schema.crmContacts.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "contact",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
