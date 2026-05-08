import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import {
  addStage,
  createPipeline,
  deleteStage,
  setDefaultPipeline,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function PipelinesPage() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;

  const pipelines = await db
    .select()
    .from(schema.crmPipelines)
    .where(eq(schema.crmPipelines.workspaceId, ctx.workspaceId))
    .orderBy(asc(schema.crmPipelines.createdAt));

  const stagesByPipeline = new Map<string, typeof schema.crmStages.$inferSelect[]>();
  for (const p of pipelines) {
    const stages = await db
      .select()
      .from(schema.crmStages)
      .where(eq(schema.crmStages.pipelineId, p.id))
      .orderBy(asc(schema.crmStages.position));
    stagesByPipeline.set(p.id, stages);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Pipelines</h1>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">New pipeline</h2>
        <form action={createPipeline} className="flex gap-3">
          <input
            name="name"
            placeholder="e.g. Renewals"
            required
            className="flex-1 rounded border px-3 py-2 text-sm"
          />
          <button className="rounded bg-black px-4 py-2 text-sm text-white">
            Create
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {pipelines.map((p) => {
          const stages = stagesByPipeline.get(p.id) ?? [];
          return (
            <div key={p.id} className="rounded border bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  {p.isDefault && (
                    <span className="rounded bg-blue-100 text-blue-800 text-[11px] px-1.5 py-0.5">
                      default
                    </span>
                  )}
                </div>
                {!p.isDefault && (
                  <form action={setDefaultPipeline}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-xs rounded border px-2 py-1 hover:bg-neutral-50">
                      Make default
                    </button>
                  </form>
                )}
              </div>

              <ol className="space-y-1 mb-3">
                {stages.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded border px-3 py-2 text-sm"
                  >
                    <div>
                      <span className="font-medium">{s.name}</span>{" "}
                      <span className="text-neutral-500">
                        · pos {s.position} · p={Number(s.probability)}
                      </span>
                      {s.isWon && (
                        <span className="ml-2 rounded bg-green-100 text-green-800 text-[11px] px-1.5 py-0.5">
                          won
                        </span>
                      )}
                      {s.isLost && (
                        <span className="ml-2 rounded bg-red-100 text-red-800 text-[11px] px-1.5 py-0.5">
                          lost
                        </span>
                      )}
                    </div>
                    <form action={deleteStage}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className="text-xs text-red-600 hover:underline">
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
                {!stages.length && (
                  <li className="text-sm text-neutral-500">No stages yet</li>
                )}
              </ol>

              <form action={addStage} className="flex gap-2">
                <input type="hidden" name="pipelineId" value={p.id} />
                <input
                  name="name"
                  placeholder="Add stage…"
                  required
                  className="flex-1 rounded border px-3 py-1.5 text-sm"
                />
                <button className="rounded bg-black px-3 py-1.5 text-sm text-white">
                  Add
                </button>
              </form>
            </div>
          );
        })}
        {!pipelines.length && (
          <div className="rounded border bg-white p-4 text-sm text-neutral-500">
            No pipelines yet.
          </div>
        )}
      </div>
    </div>
  );
}
