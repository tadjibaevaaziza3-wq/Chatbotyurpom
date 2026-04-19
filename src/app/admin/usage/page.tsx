import { desc, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function UsagePage() {
  const byProvider = await db
    .select({
      provider: schema.usageEvents.provider,
      total: sql<string>`SUM(${schema.usageEvents.costUsd})`,
      count: sql<string>`COUNT(*)`,
    })
    .from(schema.usageEvents)
    .groupBy(schema.usageEvents.provider);

  const recent = await db
    .select()
    .from(schema.usageEvents)
    .orderBy(desc(schema.usageEvents.createdAt))
    .limit(50);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Usage</h1>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {byProvider.map((p) => (
          <div key={p.provider} className="rounded border p-3 bg-white">
            <div className="text-xs uppercase text-neutral-500">
              {p.provider}
            </div>
            <div className="text-xl font-semibold">
              ${Number(p.total ?? 0).toFixed(2)}
            </div>
            <div className="text-xs text-neutral-500">
              {p.count} events
            </div>
          </div>
        ))}
        {!byProvider.length && (
          <div className="text-neutral-500">No usage yet.</div>
        )}
      </section>

      <section>
        <h2 className="font-medium mb-2">Recent events</h2>
        <div className="rounded border overflow-x-auto bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="text-left p-2">When</th>
                <th className="text-left p-2">Type</th>
                <th className="text-left p-2">Provider</th>
                <th className="text-right p-2">Cost</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <tr key={e.id} className="border-t">
                  <td className="p-2">
                    {new Date(e.createdAt).toLocaleString()}
                  </td>
                  <td className="p-2">{e.type}</td>
                  <td className="p-2">{e.provider}</td>
                  <td className="p-2 text-right">
                    ${Number(e.costUsd).toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
