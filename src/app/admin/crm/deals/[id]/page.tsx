import { notFound } from "next/navigation";
import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { addNote } from "../../contacts/actions";
import { deleteDeal, updateDeal } from "../actions";

export const dynamic = "force-dynamic";

export default async function DealPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { id } = await params;

  const [deal] = await db
    .select()
    .from(schema.crmDeals)
    .where(
      and(
        eq(schema.crmDeals.workspaceId, ctx.workspaceId),
        eq(schema.crmDeals.id, id),
      ),
    );
  if (!deal) notFound();

  const stages = await db
    .select()
    .from(schema.crmStages)
    .where(eq(schema.crmStages.pipelineId, deal.pipelineId))
    .orderBy(asc(schema.crmStages.position));

  const notes = await db
    .select()
    .from(schema.crmNotes)
    .where(
      and(
        eq(schema.crmNotes.workspaceId, ctx.workspaceId),
        eq(schema.crmNotes.dealId, id),
      ),
    )
    .orderBy(desc(schema.crmNotes.createdAt));

  const activities = await db
    .select()
    .from(schema.crmActivities)
    .where(
      and(
        eq(schema.crmActivities.workspaceId, ctx.workspaceId),
        eq(schema.crmActivities.dealId, id),
      ),
    )
    .orderBy(desc(schema.crmActivities.createdAt))
    .limit(20);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">{deal.name}</h1>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${deal.status === "won" ? "bg-green-100 text-green-800" : deal.status === "lost" ? "bg-red-100 text-red-800" : "bg-neutral-100"}`}
        >
          {deal.status}
        </span>
      </div>

      <div className="rounded border bg-white p-4 space-y-3">
        <form action={updateDeal} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="hidden" name="id" value={deal.id} />
          <Field name="name" label="Name" defaultValue={deal.name} />
          <Field name="value" label="Value" defaultValue={deal.value} type="number" />
          <Field
            name="currency"
            label="Currency"
            defaultValue={deal.currency}
          />
          <label className="text-sm">
            <span className="block text-xs text-neutral-500 mb-1">Stage</span>
            <select
              name="stageId"
              defaultValue={deal.stageId}
              className="w-full rounded border px-3 py-2 text-sm"
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-3 text-sm">
            <span className="block text-xs text-neutral-500 mb-1">
              Description
            </span>
            <textarea
              name="description"
              rows={3}
              defaultValue={deal.description ?? ""}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </label>
          <div className="md:col-span-3">
            <button className="rounded bg-black px-4 py-2 text-sm text-white">
              Save
            </button>
          </div>
        </form>
        <form action={deleteDeal}>
          <input type="hidden" name="id" value={deal.id} />
          <button className="rounded border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            Delete deal
          </button>
        </form>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Notes</h2>
        <form action={addNote} className="rounded border bg-white p-4 mb-3">
          <input type="hidden" name="dealId" value={deal.id} />
          <textarea
            name="body"
            rows={3}
            placeholder="Add a note…"
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button className="mt-2 rounded bg-black px-3 py-1.5 text-sm text-white">
            Add note
          </button>
        </form>
        <ul className="space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded border bg-white p-3 text-sm">
              <div className="text-xs text-neutral-500">
                {new Date(n.createdAt).toLocaleString()}
              </div>
              <div className="whitespace-pre-wrap mt-1">{n.body}</div>
            </li>
          ))}
          {!notes.length && (
            <li className="text-sm text-neutral-500">No notes</li>
          )}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Activities</h2>
        <ul className="space-y-1 text-sm">
          {activities.map((a) => (
            <li key={a.id} className="rounded border bg-white px-3 py-2">
              <span className="font-mono text-xs text-neutral-500">
                {new Date(a.createdAt).toLocaleString()}
              </span>{" "}
              <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs">
                {a.type}
              </span>{" "}
              {a.subject}
            </li>
          ))}
          {!activities.length && (
            <li className="text-neutral-500">No activity</li>
          )}
        </ul>
      </section>

      <div className="text-xs text-neutral-500">
        <Link href="/admin/crm/deals" className="hover:underline">
          ← Back to deals
        </Link>
      </div>
    </div>
  );
}

function Field({
  name,
  label,
  defaultValue,
  type = "text",
}: {
  name: string;
  label: string;
  defaultValue: string;
  type?: string;
}) {
  return (
    <label className="text-sm">
      <span className="block text-xs text-neutral-500 mb-1">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        type={type}
        className="w-full rounded border px-3 py-2 text-sm"
      />
    </label>
  );
}
