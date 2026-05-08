import Link from "next/link";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { listCompanies } from "@/lib/crm/repo";
import { createCompany } from "./actions";

export const dynamic = "force-dynamic";

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cursor?: string }>;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) return null;
  const { q, cursor } = await searchParams;

  const { data, nextCursor } = await listCompanies(ctx.workspaceId, {
    limit: 50,
    q,
    cursor,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Companies</h1>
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
              <th className="text-left p-3">Domain</th>
              <th className="text-left p-3">Industry</th>
              <th className="text-left p-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="p-3">
                  <Link
                    href={`/admin/crm/companies/${c.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    {c.name}
                  </Link>
                </td>
                <td className="p-3 font-mono text-xs">{c.domain ?? "—"}</td>
                <td className="p-3">{c.industry ?? "—"}</td>
                <td className="p-3 text-neutral-500">
                  {new Date(c.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {!data.length && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-neutral-500">
                  No companies yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {nextCursor && (
        <Link
          href={`/admin/crm/companies?cursor=${nextCursor}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className="text-sm text-blue-600 hover:underline"
        >
          Next page →
        </Link>
      )}

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">New company</h2>
        <form
          action={createCompany}
          className="grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            name="name"
            placeholder="Name"
            required
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="domain"
            placeholder="example.com"
            className="rounded border px-3 py-2 text-sm font-mono"
          />
          <input
            name="industry"
            placeholder="Industry"
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="website"
            placeholder="https://example.com"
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
