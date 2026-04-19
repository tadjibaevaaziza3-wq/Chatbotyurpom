import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const users = await db
    .select()
    .from(schema.users)
    .orderBy(desc(schema.users.createdAt))
    .limit(200);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Users</h1>
      <div className="rounded border overflow-x-auto bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Telegram</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Plan</th>
              <th className="text-right p-3">Credits</th>
              <th className="text-left p-3">Joined</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="p-3">{u.firstName ?? "—"}</td>
                <td className="p-3">
                  {u.telegramUsername ? `@${u.telegramUsername}` : String(u.telegramId)}
                </td>
                <td className="p-3">{u.approvalStatus}</td>
                <td className="p-3">{u.plan}</td>
                <td className="p-3 text-right">
                  ${Number(u.creditsRemaining).toFixed(2)}
                </td>
                <td className="p-3">
                  {new Date(u.createdAt).toLocaleDateString()}
                </td>
                <td className="p-3">
                  <Link
                    href={`/admin/users/${u.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {!users.length && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-neutral-500">
                  No users yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
