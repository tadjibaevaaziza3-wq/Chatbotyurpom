import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext, listAdminWorkspaces } from "@/lib/crm/workspace-context";
import { createWorkspace } from "../actions";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage() {
  const ctx = await getCurrentAdminContext();
  const workspaces = ctx
    ? await listAdminWorkspaces(ctx.adminId, ctx.isSuperAdmin)
    : [];

  let memberCounts = new Map<string, number>();
  if (workspaces.length) {
    const rows = await Promise.all(
      workspaces.map(async (w) => {
        const [r] = await db
          .select({ v: count() })
          .from(schema.workspaceMembers)
          .where(eq(schema.workspaceMembers.workspaceId, w.id));
        return [w.id, Number(r?.v ?? 0)] as const;
      }),
    );
    memberCounts = new Map(rows);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Workspaces</h1>

      <div className="rounded border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Slug</th>
              <th className="text-left p-3">Plan</th>
              <th className="text-right p-3">Members</th>
              <th className="text-left p-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {workspaces.map((w) => (
              <tr key={w.id} className="border-t">
                <td className="p-3 font-medium">{w.name}</td>
                <td className="p-3 font-mono text-xs">{w.slug}</td>
                <td className="p-3">{w.plan}</td>
                <td className="p-3 text-right">{memberCounts.get(w.id) ?? 0}</td>
                <td className="p-3">
                  {new Date(w.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {!workspaces.length && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-neutral-500">
                  No workspaces yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded border bg-white p-4">
        <h2 className="text-sm font-semibold mb-3">Create workspace</h2>
        <form action={createWorkspace} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            name="name"
            placeholder="Acme Corp"
            required
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            name="slug"
            placeholder="acme"
            required
            className="rounded border px-3 py-2 text-sm font-mono"
          />
          <button
            type="submit"
            className="rounded bg-black px-4 py-2 text-sm text-white hover:bg-neutral-800"
          >
            Create
          </button>
        </form>
        <p className="mt-2 text-xs text-neutral-500">
          A default Sales pipeline with 6 stages will be seeded automatically.
        </p>
      </div>
    </div>
  );
}
