import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const rows = await db
    .select({
      lead: schema.leads,
      course: schema.courses,
    })
    .from(schema.leads)
    .leftJoin(schema.courses, eq(schema.leads.courseId, schema.courses.id))
    .orderBy(desc(schema.leads.createdAt))
    .limit(300);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Leads</h1>
      <div className="rounded border overflow-x-auto bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Contact</th>
              <th className="text-left p-3">Course</th>
              <th className="text-left p-3">Source</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Drip</th>
              <th className="text-left p-3">Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ lead, course }) => (
              <tr key={lead.id} className="border-t">
                <td className="p-3">{lead.name ?? "—"}</td>
                <td className="p-3">
                  <div>{lead.email ?? ""}</div>
                  <div className="text-xs text-neutral-500">
                    {lead.telegramUsername ? `@${lead.telegramUsername}` : ""}
                    {lead.phone ? ` · ${lead.phone}` : ""}
                  </div>
                </td>
                <td className="p-3">{course?.title ?? "—"}</td>
                <td className="p-3">{lead.source}</td>
                <td className="p-3">{lead.status}</td>
                <td className="p-3">{lead.dripStep}/5</td>
                <td className="p-3">
                  {new Date(lead.createdAt).toLocaleDateString()}
                </td>
                <td className="p-3">
                  <Link
                    href={`/admin/leads/${lead.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={8} className="p-4 text-center text-neutral-500">
                  No leads yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
