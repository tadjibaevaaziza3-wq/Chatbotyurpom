import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function CoursesAdminPage() {
  const rows = await db
    .select({
      course: schema.courses,
      leadCount: sql<number>`count(${schema.leads.id})`.as("lead_count"),
    })
    .from(schema.courses)
    .leftJoin(schema.leads, eq(schema.leads.courseId, schema.courses.id))
    .groupBy(schema.courses.id)
    .orderBy(desc(schema.courses.createdAt));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Courses</h1>
      </div>
      <div className="rounded border overflow-x-auto bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="text-left p-3">Title</th>
              <th className="text-left p-3">Slug</th>
              <th className="text-left p-3">Status</th>
              <th className="text-right p-3">Price</th>
              <th className="text-right p-3">Leads</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ course, leadCount }) => (
              <tr key={course.id} className="border-t">
                <td className="p-3">{course.title}</td>
                <td className="p-3">
                  <a
                    href={`/courses/${course.slug}`}
                    target="_blank"
                    className="text-blue-600 hover:underline"
                  >
                    /{course.slug}
                  </a>
                </td>
                <td className="p-3">{course.status}</td>
                <td className="p-3 text-right">
                  ${Number(course.priceUsd).toFixed(0)}
                </td>
                <td className="p-3 text-right">{Number(leadCount)}</td>
                <td className="p-3">
                  <Link
                    href={`/admin/courses/${course.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-neutral-500">
                  No courses yet. Run the seed script to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
