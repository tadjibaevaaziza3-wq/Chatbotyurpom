import Link from "next/link";
import {
  getCurrentAdminContext,
  listAdminWorkspaces,
} from "@/lib/crm/workspace-context";
import { setWorkspace } from "./actions";

export const dynamic = "force-dynamic";

export default async function CrmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getCurrentAdminContext();
  if (!ctx) {
    return (
      <div className="rounded border bg-amber-50 p-4 text-sm">
        <div className="font-semibold">No workspace yet</div>
        <p className="mt-1">
          You don&apos;t have access to any CRM workspace.{" "}
          <Link href="/admin/crm/workspaces" className="text-blue-600 underline">
            Create one
          </Link>{" "}
          to get started.
        </p>
        <div className="mt-4">{children}</div>
      </div>
    );
  }
  const workspaces = await listAdminWorkspaces(ctx.adminId, ctx.isSuperAdmin);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 border-b pb-3 text-sm">
        <span className="text-neutral-500">Workspace:</span>
        <form action={setWorkspace} className="flex items-center gap-2">
          <select
            name="workspace_id"
            defaultValue={ctx.workspaceId}
            className="rounded border px-2 py-1 text-sm"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded border px-2 py-1 text-xs hover:bg-neutral-100"
          >
            Switch
          </button>
        </form>
        <span className="ml-auto text-xs text-neutral-500">
          {ctx.isSuperAdmin ? "super_admin" : ctx.role} · /{ctx.workspace.slug}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}
