import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { approveUser, rejectUser, suspendUser, adjustCredits } from "./actions";

export const dynamic = "force-dynamic";

export default async function UserDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, id));
  if (!user) notFound();

  const projects = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.userId, id));

  const [usage] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${schema.usageEvents.costUsd}), 0)`,
    })
    .from(schema.usageEvents)
    .where(eq(schema.usageEvents.userId, id));

  const recentPosts = await db
    .select()
    .from(schema.posts)
    .where(eq(schema.posts.userId, id))
    .orderBy(desc(schema.posts.createdAt))
    .limit(25);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">
        {user.firstName ?? "—"}{" "}
        <span className="text-sm text-neutral-500 font-normal">
          {user.telegramUsername ? `@${user.telegramUsername}` : String(user.telegramId)}
        </span>
      </h1>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Info label="Status" value={user.approvalStatus} />
        <Info label="Plan" value={user.plan} />
        <Info
          label="Credits"
          value={`$${Number(user.creditsRemaining).toFixed(2)}`}
        />
        <Info label="Total spend" value={`$${Number(usage?.total ?? 0).toFixed(2)}`} />
      </section>

      <section className="flex gap-2">
        <form action={approveUser}>
          <input type="hidden" name="userId" value={user.id} />
          <button className="rounded bg-green-600 text-white px-3 py-1 text-sm">
            Approve
          </button>
        </form>
        <form action={rejectUser}>
          <input type="hidden" name="userId" value={user.id} />
          <button className="rounded bg-red-600 text-white px-3 py-1 text-sm">
            Reject
          </button>
        </form>
        <form action={suspendUser}>
          <input type="hidden" name="userId" value={user.id} />
          <button className="rounded bg-yellow-600 text-white px-3 py-1 text-sm">
            Suspend
          </button>
        </form>
      </section>

      <section>
        <h2 className="font-medium mb-2">Adjust credits</h2>
        <form action={adjustCredits} className="flex gap-2 items-center">
          <input type="hidden" name="userId" value={user.id} />
          <input
            name="amount"
            type="number"
            step="0.01"
            placeholder="e.g. 5.00"
            className="border rounded px-2 py-1 text-sm"
            required
          />
          <button className="rounded bg-black text-white px-3 py-1 text-sm">
            Add
          </button>
        </form>
      </section>

      <section>
        <h2 className="font-medium mb-2">Projects ({projects.length})</h2>
        <ul className="space-y-1 text-sm">
          {projects.map((p) => (
            <li key={p.id}>
              <span className="font-medium">{p.name}</span>{" "}
              <span className="text-neutral-500">
                ({p.defaultLanguage})
              </span>
            </li>
          ))}
          {!projects.length && (
            <li className="text-neutral-500">No projects.</li>
          )}
        </ul>
      </section>

      <section>
        <h2 className="font-medium mb-2">Recent posts</h2>
        <ul className="space-y-2 text-sm">
          {recentPosts.map((p) => (
            <li key={p.id} className="border rounded p-2">
              <div className="flex justify-between">
                <span className="uppercase text-xs text-neutral-500">
                  {p.status} · {p.language}
                </span>
                <span className="text-xs text-neutral-500">
                  {new Date(p.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="mt-1 line-clamp-3">{p.text || "—"}</div>
            </li>
          ))}
          {!recentPosts.length && (
            <li className="text-neutral-500">No posts.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border p-3 bg-white">
      <div className="text-xs uppercase text-neutral-500">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
