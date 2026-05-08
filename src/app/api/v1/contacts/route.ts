import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db/client";
import { ContactCreate } from "@/lib/crm/validators";
import {
  authenticate,
  parseListQuery,
  requireScope,
} from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { listContacts } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "contacts", "read");
    const q = parseListQuery(req);
    const { data, nextCursor } = await listContacts(authed.workspaceId, q);
    return NextResponse.json({ data, next_cursor: nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "contacts", "write");
    const body = ContactCreate.parse(await req.json());
    const [row] = await db
      .insert(schema.crmContacts)
      .values({ ...body, workspaceId: authed.workspaceId })
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "created",
      entityType: "contact",
      entityId: row.id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
