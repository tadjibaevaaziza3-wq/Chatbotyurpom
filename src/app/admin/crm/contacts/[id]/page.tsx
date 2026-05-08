import { notFound } from "next/navigation";
import { and, desc, eq, or } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { addNote, deleteContact, updateContact } from "../actions";

export const dynamic = "force-dynamic";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { id } = await params;

  const [contact] = await db
    .select()
    .from(schema.crmContacts)
    .where(
      and(
        eq(schema.crmContacts.workspaceId, ctx.workspaceId),
        eq(schema.crmContacts.id, id),
      ),
    );
  if (!contact) notFound();

  const notes = await db
    .select()
    .from(schema.crmNotes)
    .where(
      and(
        eq(schema.crmNotes.workspaceId, ctx.workspaceId),
        eq(schema.crmNotes.contactId, id),
      ),
    )
    .orderBy(desc(schema.crmNotes.createdAt));

  const activities = await db
    .select()
    .from(schema.crmActivities)
    .where(
      and(
        eq(schema.crmActivities.workspaceId, ctx.workspaceId),
        eq(schema.crmActivities.contactId, id),
      ),
    )
    .orderBy(desc(schema.crmActivities.createdAt))
    .limit(20);

  const dealsFilter = contact.companyId
    ? or(
        eq(schema.crmDeals.contactId, id),
        eq(schema.crmDeals.companyId, contact.companyId),
      )!
    : eq(schema.crmDeals.contactId, id);
  const deals = await db
    .select()
    .from(schema.crmDeals)
    .where(and(eq(schema.crmDeals.workspaceId, ctx.workspaceId), dealsFilter))
    .orderBy(desc(schema.crmDeals.createdAt));

  const name =
    [contact.firstName, contact.lastName].filter(Boolean).join(" ") || "Contact";

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{name}</h1>

      <div className="rounded border bg-white p-4 space-y-3">
        <form action={updateContact} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="hidden" name="id" value={contact.id} />
          <Field name="firstName" label="First name" defaultValue={contact.firstName ?? ""} />
          <Field name="lastName" label="Last name" defaultValue={contact.lastName ?? ""} />
          <Field name="email" label="Email" defaultValue={contact.email ?? ""} type="email" />
          <Field name="phone" label="Phone" defaultValue={contact.phone ?? ""} />
          <Field name="jobTitle" label="Job title" defaultValue={contact.jobTitle ?? ""} />
          <label className="text-sm">
            <span className="block text-xs text-neutral-500 mb-1">Status</span>
            <select
              name="status"
              defaultValue={contact.status}
              className="w-full rounded border px-3 py-2 text-sm"
            >
              {["lead", "active", "customer", "archived"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="md:col-span-3">
            <button className="rounded bg-black px-4 py-2 text-sm text-white">
              Save
            </button>
          </div>
        </form>
        <form action={deleteContact}>
          <input type="hidden" name="id" value={contact.id} />
          <button className="rounded border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50">
            Delete contact
          </button>
        </form>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Notes</h2>
        <form action={addNote} className="rounded border bg-white p-4 mb-3">
          <input type="hidden" name="contactId" value={contact.id} />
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
        <h2 className="mb-2 text-sm font-semibold">Related deals</h2>
        <ul className="space-y-1 text-sm">
          {deals.map((d) => (
            <li key={d.id} className="rounded border bg-white px-3 py-2 flex justify-between">
              <a href={`/admin/crm/deals/${d.id}`} className="text-blue-600 hover:underline">
                {d.name}
              </a>
              <span className="text-neutral-500">${Number(d.value).toLocaleString()} {d.currency} · {d.status}</span>
            </li>
          ))}
          {!deals.length && <li className="text-neutral-500">No deals</li>}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Recent activities</h2>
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
          {!activities.length && <li className="text-neutral-500">No activity</li>}
        </ul>
      </section>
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
