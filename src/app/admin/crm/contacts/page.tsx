import Link from "next/link";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { listContacts } from "@/lib/crm/repo";
import { createContact } from "./actions";

export const dynamic = "force-dynamic";

export default async function ContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cursor?: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { q, cursor } = await searchParams;

  const { data, nextCursor } = await listContacts(ctx.workspaceId, {
    limit: 50,
    q,
    cursor,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Contacts</h1>
        <form className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search…"
            className="rounded border px-3 py-1.5 text-sm"
          />
          <button className="rounded border px-3 py-1.5 text-sm">Search</button>
        </form>
      </div>

      <div className="rounded border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Email</th>
              <th className="text-left p-3">Phone</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => {
              const name = [c.firstName, c.lastName].filter(Boolean).join(" ") || "—";
              return (
                <tr key={c.id} className="border-t">
                  <td className="p-3">
                    <Link
                      href={`/admin/crm/contacts/${c.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {name}
                    </Link>
                  </td>
                  <td className="p-3">{c.email ?? "—"}</td>
                  <td className="p-3">{c.phone ?? "—"}</td>
                  <td className="p-3">{c.status}</td>
                  <td className="p-3 text-neutral-500">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              );
            })}
            {!data.length && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-neutral-500">
                  No contacts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {nextCursor && (
        <Link
          href={`/admin/crm/contacts?cursor=${nextCursor}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className="text-sm text-blue-600 hover:underline"
        >
          Next page →
        </Link>
      )}

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">New contact</h2>
        <form
          action={createContact}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            name="firstName"
            placeholder="First name"
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="lastName"
            placeholder="Last name"
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="email"
            type="email"
            placeholder="Email"
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="phone"
            placeholder="Phone"
            className="rounded border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="md:col-span-4 rounded bg-black px-4 py-2 text-sm text-white"
          >
            Create
          </button>
        </form>
      </div>
    </div>
  );
}
