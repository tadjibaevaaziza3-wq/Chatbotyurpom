import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { authenticate } from "@/lib/crm/request";
import { errorResponse } from "@/lib/crm/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    const [ws] = await db
      .select()
      .from(schema.workspaces)
      .where(eq(schema.workspaces.id, authed.workspaceId));
    return NextResponse.json({
      data: {
        api_key: {
          id: authed.apiKey.id,
          name: authed.apiKey.name,
          scopes: authed.apiKey.scopes,
        },
        workspace: ws,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
