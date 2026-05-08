import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { createDeal, moveDealToStage } from "./actions";

export const dynamic = "force-dynamic";

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<{ pipeline?: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { pipeline: pipelineParam } = await searchParams;

  const pipelines = await db
    .select()
    .from(schema.crmPipelines)
    .where(eq(schema.crmPipelines.workspaceId, ctx.workspaceId))
    .orderBy(asc(schema.crmPipelines.createdAt));

  const activePipeline =
    pipelines.find((p) => p.id === pipelineParam) ??
    pipelines.find((p) => p.isDefault) ??
    pipelines[0];

  if (!activePipeline) {
    return (
      <div className="rounded border bg-amber-50 p-4 text-sm">
        No pipelines yet.{" "}
        <Link href="/admin/crm/pipelines" className="text-blue-600 underline">
          Create one
        </Link>
        .
      </div>
    );
  }

  const stages = await db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.pipelineId, activePipeline.id))
    .orderBy(asc(schema.crmStages.position));

  const deals = await db
    .select()
    .from(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.pipelineId, activePipeline.id),
      ),
    );

  const byStage = new Map<string, typeof deals>();
  for (const s of stages) byStage.set(s.id, []);
  for (const d of deals) {
    const arr = byStage.get(d.stageId);
    if (arr) arr.push(d);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Deals</h1>
        <form className="flex items-center gap-2">
          <select
            name="pipeline"
            defaultValue={activePipeline.id}
            className="rounded border px-2 py-1 text-sm"
          >
            {pipelines.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button className="rounded border px-2 py-1 text-xs">View</button>
        </form>
      </div>

      <div className="overflow-x-auto">
        <div
          className="grid gap-3 min-w-max"
          style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(240px,1fr))` }}
        >
          {stages.map((s) => {
            const list = byStage.get(s.id) ?? [];
            const total = list.reduce((sum, d) => sum + Number(d.value), 0);
            return (
              <div key={s.id} className="rounded border bg-neutral-50">
                <div
                  className={`p-2 border-b text-xs uppercase tracking-wide ${s.isWon ? "bg-green-50 text-green-800" : s.isLost ? "bg-red-50 text-red-800" : "text-neutral-600"}`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">{s.name}</span>
                    <span>{list.length}</span>
                  </div>
                  <div className="text-[10px] mt-0.5">
                    ${total.toLocaleString()}
                  </div>
                </div>
                <ul className="p-2 space-y-2 min-h-[120px]">
                  {list.map((d) => (
                    <li
                      key={d.id}
                      className="rounded border bg-white p-2 text-xs space-y-1"
                    >
                      <Link
                        href={`/admin/crm/deals/${d.id}`}
                        className="block font-medium text-blue-700 hover:underline"
                      >
                        {d.name}
                      </Link>
                      <div className="text-neutral-500">
                        ${Number(d.value).toLocaleString()} {d.currency}
                      </div>
                      <form action={moveDealToStage} className="flex gap-1">
                        <input type="hidden" name="deal_id" value={d.id} />
                        <select
                          name="stage_id"
                          defaultValue={d.stageId}
                          className="flex-1 rounded border px-1 py-0.5 text-[11px]"
                        >
                          {stages.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                        <button className="rounded border px-1.5 text-[11px]">
                          ⇨
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">New deal</h2>
        <form
          action={createDeal}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input type="hidden" name="pipelineId" value={activePipeline.id} />
          <input
            name="name"
            placeholder="Deal name"
            required
            className="md:col-span-2 rounded border px-3 py-2 text-sm"
          />
          <input
            name="value"
            type="number"
            placeholder="Value"
            defaultValue="0"
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="currency"
            placeholder="USD"
            defaultValue="USD"
            maxLength={3}
            className="rounded border px-3 py-2 text-sm uppercase"
          />
          <button
            type="submit"
            className="md:col-span-4 rounded bg-black px-4 py-2 text-sm text-white"
          >
            Create deal in {activePipeline.name}
          </button>
        </form>
      </div>
    </div>
  );
}
