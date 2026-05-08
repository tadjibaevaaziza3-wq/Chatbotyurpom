import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { StageCreate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse, Errors } from "@/lib/crm/errors";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "stages", "write");
    const body = StageCreate.parse(await req.json());

    const [pipeline] = await db
      .select()
      .from(schema.crmPipelines)
      .where(eq(schema.crmPipelines.id, body.pipelineId));
    if (!pipeline || pipeline.workspaceId !== authed.workspaceId) {
      throw Errors.notFound("Pipeline");
    }

    const [row] = await db
      .insert(schema.crmStages)
      .values({
        ...body,
        probability:
          body.probability != null ? body.probability.toString() : undefined,
      })
      .returning();
    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "created",
      entityType: "stage",
      entityId: row.id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
