import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { CompanyUpdate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";
import { getById } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "companies", "read");
    const { id } = await ctx.params;
    const row = await getById(schema.crmCompanies, authed.workspaceId, id, "Company");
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
    requireScope(authed, "companies", "write");
    const { id } = await ctx.params;
    await getById(schema.crmCompanies, authed.workspaceId, id, "Company");
    const body = CompanyUpdate.parse(await req.json());
    const [row] = await db
      .update(schema.crmCompanies)
      .set(body)
      .where(
        and(
          eq(schema.crmCompanies.workspaceId, authed.workspaceId),
          eq(schema.crmCompanies.id, id),
        ),
      )
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "updated",
      entityType: "company",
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
    requireScope(authed, "companies", "delete");
    const { id } = await ctx.params;
    await getById(schema.crmCompanies, authed.workspaceId, id, "Company");
    await db
      .delete(schema.crmCompanies)
      .where(
        and(
          eq(schema.crmCompanies.workspaceId, authed.workspaceId),
          eq(schema.crmCompanies.id, id),
        ),
      );
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "deleted",
      entityType: "company",
      entityId: id,
    });
    return NextResponse.json({ data: { id, deleted: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
