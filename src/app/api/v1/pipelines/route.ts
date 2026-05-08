import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { PipelineCreate } from "@/lib/crm/validators";
import { authenticate, requireScope } from "@/lib/crm/request";
import { errorResponse, Errors } from "@/lib/crm/errors";
import { listPipelines, listStagesForPipeline } from "@/lib/crm/repo";
import { audit } from "@/lib/crm/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "pipelines", "read");
    const pipelines = await listPipelines(authed.workspaceId);
    const out = await Promise.all(
      pipelines.map(async (p) => ({
        ...p,
        stages: await listStagesForPipeline(p.id),
      })),
    );
    return NextResponse.json({ data: out });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const authed = await authenticate(req);
    requireScope(authed, "pipelines", "write");
    const body = PipelineCreate.parse(await req.json());

    if (body.isDefault) {
      await db
        .update(schema.crmPipelines)
        .set({ isDefault: false })
        .where(
          and(
            eq(schema.crmPipelines.workspaceId, authed.workspaceId),
            eq(schema.crmPipelines.isDefault, true),
          ),
        );
    }

    let row;
    try {
      [row] = await db
        .insert(schema.crmPipelines)
        .values({ ...body, workspaceId: authed.workspaceId })
        .returning();
    } catch {
      throw Errors.conflict("Pipeline name already exists in this workspace");
    }

    await audit({
      workspaceId: authed.workspaceId,
      actor: { type: "api_key", id: authed.apiKey.id },
      action: "created",
      entityType: "pipeline",
      entityId: row.id,
      diff: body as Record<string, unknown>,
    });
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
