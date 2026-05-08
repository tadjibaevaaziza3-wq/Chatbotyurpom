import Link from "next/link";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { getCurrentAdminContext } from "@/lib/crm/workspace-context";
import { dealMetrics } from "@/lib/crm/repo";

export const dynamic = "force-dynamic";

export default async function CrmDashboard() {
  const ctx = await getCurrentAdminContext();
  if (!ctx) {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">CRM</h1>
        <p className="text-sm text-neutral-600">
          You don&apos;t have a workspace yet.{" "}
          <Link
            href="/admin/crm/workspaces"
            className="text-blue-600 underline"
          >
            Create one
          </Link>
          .
        </p>
      </div>
    );
  }

  const ws = ctx.workspaceId;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [contacts] = await db
    .select({ v: count() })
    .from(schema.crmContacts)
    .where(eq(schema.crmContacts.workspaceId, ws));
  const [companies] = await db
    .select({ v: count() })
    .from(schema.crmCompanies)
    .where(eq(schema.crmCompanies.workspaceId, ws));
  const [openTasks] = await db
    .select({ v: count() })
    .from(schema.crmTasks)
    .where(
      and(
        eq(schema.crmTasks.workspaceId, ws),
        eq(schema.crmTasks.status, "open"),
      ),
    );
  const metrics = await dealMetrics(ws);

  const recentDeals = await db
    .select()
    .from(schema.crmDeals)
    .where(eq(schema.crmDeals.workspaceId, ws))
    .orderBy(desc(schema.crmDeals.createdAt))
    .limit(8);

  const recentActivity = await db
    .select()
    .from(schema.crmAuditLog)
    .where(
      and(
        eq(schema.crmAuditLog.workspaceId, ws),
        gte(schema.crmAuditLog.createdAt, sevenDaysAgo),
      ),
    )
    .orderBy(desc(schema.crmAuditLog.createdAt))
    .limit(10);

  const stats = [
    { label: "Contacts", value: contacts?.v ?? 0 },
    { label: "Companies", value: companies?.v ?? 0 },
    { label: "Open deals", value: metrics?.open ?? 0 },
    {
      label: "Pipeline value",
      value: `$${Number(metrics?.pipelineValue ?? 0).toLocaleString()}`,
    },
    { label: "Won deals", value: metrics?.won ?? 0 },
    {
      label: "Won value",
      value: `$${Number(metrics?.wonValue ?? 0).toLocaleString()}`,
    },
    { label: "Lost", value: metrics?.lost ?? 0 },
    { label: "Open tasks", value: openTasks?.v ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">{ctx.workspace.name}</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded border bg-white p-4">
            <div className="text-xs uppercase text-neutral-500">{s.label}</div>
            <div className="mt-1 text-2xl font-semibold">{s.value}</div>
          </div>
        ))}
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded border bg-white">
          <div className="border-b p-3 text-sm font-medium">Recent deals</div>
          <ul className="divide-y text-sm">
            {recentDeals.map((d) => (
              <li key={d.id} className="flex items-center justify-between p-3">
                <Link
                  href={`/admin/crm/deals/${d.id}`}
                  className="hover:underline"
                >
                  {d.name}
                </Link>
                <span className="text-neutral-500">
                  ${Number(d.value).toLocaleString()} {d.currency}
                </span>
              </li>
            ))}
            {!recentDeals.length && (
              <li className="p-4 text-center text-neutral-500">No deals yet</li>
            )}
          </ul>
        </div>

        <div className="rounded border bg-white">
          <div className="border-b p-3 text-sm font-medium">Activity</div>
          <ul className="divide-y text-sm">
            {recentActivity.map((a) => (
              <li key={a.id} className="p-3">
                <span className="font-mono text-xs text-neutral-500">
                  {new Date(a.createdAt).toLocaleString()}
                </span>{" "}
                <span className="text-neutral-700">
                  {a.action} {a.entityType} {a.entityId.slice(0, 8)}
                </span>
              </li>
            ))}
            {!recentActivity.length && (
              <li className="p-4 text-center text-neutral-500">No activity</li>
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}
