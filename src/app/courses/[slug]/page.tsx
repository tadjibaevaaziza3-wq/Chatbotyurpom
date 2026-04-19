import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { LeadForm } from "./LeadForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [course] = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.slug, slug));
  if (!course) return { title: "Курс не найден" };
  return {
    title: `${course.title} — ${course.subtitle ?? "Курс"}`,
    description: course.description?.slice(0, 160),
  };
}

export default async function CoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [course] = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.slug, slug));
  if (!course || course.status !== "published") notFound();

  const outline = (course.outline ?? []) as {
    title: string;
    lessons: string[];
  }[];
  const benefits = (course.benefits ?? []) as string[];

  return (
    <main className="min-h-screen bg-white">
      {/* Hero */}
      <section className="bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="text-xs uppercase tracking-widest opacity-80">
            {course.durationWeeks} недель · поток с наставником
          </div>
          <h1 className="mt-4 text-4xl sm:text-5xl font-semibold tracking-tight">
            {course.title}
          </h1>
          {course.subtitle && (
            <p className="mt-4 text-xl opacity-90 max-w-2xl">
              {course.subtitle}
            </p>
          )}
          <div className="mt-8 flex gap-3">
            <a
              href="#enroll"
              className="rounded-lg bg-white text-indigo-700 px-5 py-3 text-sm font-medium hover:bg-neutral-100"
            >
              Записаться · ${Number(course.priceUsd).toFixed(0)}
            </a>
            <a
              href="#program"
              className="rounded-lg border border-white/40 px-5 py-3 text-sm font-medium hover:bg-white/10"
            >
              Программа курса
            </a>
          </div>
        </div>
      </section>

      {/* Description */}
      {course.description && (
        <section className="max-w-3xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-semibold">О курсе</h2>
          <p className="mt-4 text-neutral-700 leading-relaxed whitespace-pre-line">
            {course.description}
          </p>
        </section>
      )}

      {/* Benefits */}
      {!!benefits.length && (
        <section className="bg-neutral-50">
          <div className="max-w-5xl mx-auto px-6 py-16">
            <h2 className="text-2xl font-semibold">Что вы получите</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {benefits.map((b, i) => (
                <li
                  key={i}
                  className="rounded-lg bg-white border p-4 text-sm text-neutral-700"
                >
                  ✓ {b}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Outline */}
      {!!outline.length && (
        <section id="program" className="max-w-3xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-semibold">Программа</h2>
          <ol className="mt-6 space-y-4">
            {outline.map((mod, i) => (
              <li key={i} className="rounded-lg border p-5">
                <div className="text-xs uppercase tracking-wider text-neutral-500">
                  Модуль {i + 1}
                </div>
                <div className="mt-1 font-semibold">{mod.title}</div>
                <ul className="mt-3 list-disc pl-5 text-sm text-neutral-700 space-y-1">
                  {mod.lessons.map((l, j) => (
                    <li key={j}>{l}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Lead form */}
      <section id="enroll" className="bg-neutral-900 text-white">
        <div className="max-w-2xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-semibold">Оставьте заявку</h2>
          <p className="mt-2 text-neutral-300 text-sm">
            Мы пришлём программу, бонусные материалы и условия записи на поток.
          </p>
          <div className="mt-8">
            <LeadForm courseId={course.id} courseSlug={course.slug} />
          </div>
        </div>
      </section>
    </main>
  );
}
