import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { launchPromoCampaign, updateCourseStatus } from "./actions";

export const dynamic = "force-dynamic";

export default async function CourseAdminDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [course] = await db
    .select()
    .from(schema.courses)
    .where(eq(schema.courses.id, id));
  if (!course) notFound();

  const assets = await db
    .select()
    .from(schema.marketingAssets)
    .where(eq(schema.marketingAssets.courseId, id))
    .orderBy(desc(schema.marketingAssets.createdAt))
    .limit(50);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">{course.title}</h1>
          <div className="text-sm text-neutral-500">/{course.slug}</div>
        </div>
        <form
          action={async () => {
            "use server";
            await updateCourseStatus(
              course.id,
              course.status === "published" ? "draft" : "published",
            );
          }}
        >
          <button className="rounded border px-3 py-1.5 text-sm bg-white hover:bg-neutral-50">
            {course.status === "published" ? "Unpublish" : "Publish"}
          </button>
        </form>
      </div>

      <section className="rounded border bg-white p-5 space-y-4">
        <h2 className="font-semibold">Launch promo campaign</h2>
        <p className="text-sm text-neutral-600">
          Generates AI posts + images for every platform × language combo.
          Results land in the table below.
        </p>
        <form
          action={launchPromoCampaign.bind(null, course.id)}
          className="space-y-4"
        >
          <div>
            <div className="text-xs uppercase tracking-wider text-neutral-500 mb-2">
              Platforms
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {["telegram", "instagram", "twitter", "facebook", "linkedin"].map(
                (p) => (
                  <label key={p} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      name="platform"
                      value={p}
                      defaultChecked={["telegram", "instagram", "twitter"].includes(
                        p,
                      )}
                    />
                    {p}
                  </label>
                ),
              )}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-neutral-500 mb-2">
              Languages
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {(["ru", "uz", "en"] as const).map((l) => (
                <label key={l} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    name="language"
                    value={l}
                    defaultChecked
                  />
                  {l.toUpperCase()}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-neutral-500 mb-1">
              Angle (optional)
            </label>
            <input
              name="angle"
              placeholder="e.g. 'For designers switching to AI-assisted coding'"
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </div>
          <button className="rounded bg-black text-white px-4 py-2 text-sm">
            Generate campaign
          </button>
        </form>
      </section>

      <section>
        <h2 className="font-semibold mb-3">Generated assets</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => (
            <div key={a.id} className="rounded border bg-white overflow-hidden">
              {a.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.imageUrl}
                  alt=""
                  className="w-full aspect-square object-cover"
                />
              ) : (
                <div className="w-full aspect-square bg-neutral-100" />
              )}
              <div className="p-3 space-y-2">
                <div className="text-xs uppercase tracking-wider text-neutral-500">
                  {a.platform} · {a.language} · {a.status}
                </div>
                <div className="text-sm whitespace-pre-line line-clamp-6">
                  {a.text}
                </div>
              </div>
            </div>
          ))}
          {!assets.length && (
            <div className="text-sm text-neutral-500">
              No assets yet. Launch a campaign above.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
