import { and, count, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [pending] = await db
    .select({ v: count() })
    .from(schema.users)
    .where(eq(schema.users.approvalStatus, "pending"));

  const [publishedToday] = await db
    .select({ v: count() })
    .from(schema.posts)
    .where(
      and(
        eq(schema.posts.status, "published"),
        gte(schema.posts.publishedAt, dayAgo),
      ),
    );

  const [costToday] = await db
    .select({ v: sql<string>`COALESCE(SUM(${schema.usageEvents.costUsd}), 0)` })
    .from(schema.usageEvents)
    .where(gte(schema.usageEvents.createdAt, dayAgo));

  const [activeUsers] = await db
    .select({ v: count() })
    .from(schema.users)
    .where(eq(schema.users.approvalStatus, "approved"));

  const stats = [
    { label: "Pending approvals", value: pending?.v ?? 0 },
    { label: "Posts published today", value: publishedToday?.v ?? 0 },
    { label: "Cost today (USD)", value: `$${Number(costToday?.v ?? 0).toFixed(2)}` },
    { label: "Active users", value: activeUsers?.v ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Overview</h1>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded border p-4 bg-white flex flex-col gap-2"
          >
            <div className="text-xs uppercase text-neutral-500">{s.label}</div>
            <div className="text-2xl font-semibold">{s.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
