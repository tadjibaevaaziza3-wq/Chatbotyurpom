import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { logActivity } from "./actions";

export const dynamic = "force-dynamic";

export default async function ActivitiesPage() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;

  const activities = await db
    .select()
    .from(schema.crmActivities)
    .where(eq(schema.crmActivities.workspaceId, ctx.workspaceId))
    .orderBy(desc(schema.crmActivities.createdAt))
    .limit(100);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Activities</h1>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">Log activity</h2>
        <form
          action={logActivity}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <select
            name="type"
            className="rounded border px-3 py-2 text-sm"
            defaultValue="call"
          >
            {["call", "email", "meeting", "sms", "task", "other"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            name="subject"
            placeholder="Subject"
            required
            className="md:col-span-2 rounded border px-3 py-2 text-sm"
          />
          <input
            name="dueAt"
            type="datetime-local"
            className="rounded border px-3 py-2 text-sm"
          />
          <textarea
            name="description"
            rows={2}
            placeholder="Notes (optional)"
            className="md:col-span-4 rounded border px-3 py-2 text-sm"
          />
          <button className="md:col-span-4 rounded bg-black px-4 py-2 text-sm text-white">
            Save
          </button>
        </form>
      </div>

      <div className="rounded border bg-white">
        <ul className="divide-y text-sm">
          {activities.map((a) => (
            <li key={a.id} className="p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">{a.subject}</div>
                <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px]">
                  {a.type}
                </span>
              </div>
              <div className="text-xs text-neutral-500">
                {new Date(a.createdAt).toLocaleString()} · {a.status}
              </div>
              {a.description && (
                <div className="mt-1 text-neutral-700 whitespace-pre-wrap">
                  {a.description}
                </div>
              )}
            </li>
          ))}
          {!activities.length && (
            <li className="p-4 text-center text-neutral-500">
              No activities yet.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
