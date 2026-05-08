import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { createTask, toggleTask } from "./actions";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;

  const open = await db
    .select()
    .from(schema.crmTasks)
    .where(eq(schema.crmTasks.workspaceId, ctx.workspaceId))
    .orderBy(asc(schema.crmTasks.dueAt), desc(schema.crmTasks.createdAt))
    .limit(200);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Tasks</h1>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">New task</h2>
        <form
          action={createTask}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            name="title"
            placeholder="Title"
            required
            className="md:col-span-2 rounded border px-3 py-2 text-sm"
          />
          <input
            name="dueAt"
            type="datetime-local"
            className="rounded border px-3 py-2 text-sm"
          />
          <select
            name="priority"
            defaultValue="normal"
            className="rounded border px-3 py-2 text-sm"
          >
            {["low", "normal", "high", "urgent"].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button className="md:col-span-4 rounded bg-black px-4 py-2 text-sm text-white">
            Add task
          </button>
        </form>
      </div>

      <div className="rounded border bg-white">
        <ul className="divide-y text-sm">
          {open.map((t) => (
            <li key={t.id} className="flex items-center gap-3 p-3">
              <form action={toggleTask}>
                <input type="hidden" name="id" value={t.id} />
                <button
                  className={`h-4 w-4 rounded border ${t.status === "done" ? "bg-green-500 border-green-600" : "bg-white"}`}
                  aria-label="toggle"
                />
              </form>
              <div className="flex-1">
                <div
                  className={`${t.status === "done" ? "line-through text-neutral-400" : ""}`}
                >
                  {t.title}
                </div>
                <div className="text-xs text-neutral-500">
                  {t.dueAt ? new Date(t.dueAt).toLocaleString() : "no due"} ·{" "}
                  {t.priority}
                </div>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[11px] ${t.status === "done" ? "bg-green-100 text-green-800" : "bg-neutral-100"}`}
              >
                {t.status}
              </span>
            </li>
          ))}
          {!open.length && (
            <li className="p-4 text-center text-neutral-500">No tasks yet</li>
          )}
        </ul>
      </div>
    </div>
  );
}
