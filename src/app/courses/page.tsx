import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Курсы — Vibecoding & AI" };

export default async function CoursesIndex() {
  const rows = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.status, "published"))
    .orderBy(desc(schema.courses.createdAt));

  return (
    <main className="min-h-screen bg-neutral-50">
      <div className="max-w-5xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Курсы</h1>
        <p className="mt-2 text-neutral-600">
          Vibecoding, AI-агенты, и автоматизация маркетинга.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {rows.map((c) => (
            <Link
              key={c.id}
              href={`/courses/${c.slug}`}
              className="block rounded-xl border bg-white p-6 hover:shadow-md transition"
            >
              <div className="text-xs uppercase tracking-wider text-neutral-500">
                {c.durationWeeks} недель · ${Number(c.priceUsd).toFixed(0)}
              </div>
              <h2 className="mt-2 text-xl font-semibold">{c.title}</h2>
              {c.subtitle && (
                <p className="mt-1 text-sm text-neutral-600">{c.subtitle}</p>
              )}
            </Link>
          ))}
          {!rows.length && (
            <div className="text-neutral-500 text-sm">
              Скоро появятся курсы. Загляните позже.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
