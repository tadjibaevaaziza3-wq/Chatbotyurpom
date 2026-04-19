import { desc } from "drizzle-orm";
import { db, schema } from "@/db/client";

export const dynamic = "force-dynamic";

export default async function PostsPage() {
  const rows = await db
    .select({
      id: schema.posts.id,
      status: schema.posts.status,
      language: schema.posts.language,
      text: schema.posts.text,
      imageUrl: schema.posts.imageUrl,
      createdAt: schema.posts.createdAt,
      targetPlatforms: schema.posts.targetPlatforms,
    })
    .from(schema.posts)
    .orderBy(desc(schema.posts.createdAt))
    .limit(200);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Posts</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rows.map((r) => (
          <div key={r.id} className="rounded border p-3 bg-white space-y-2">
            <div className="flex justify-between text-xs text-neutral-500 uppercase">
              <span>{r.status} · {r.language}</span>
              <span>{new Date(r.createdAt).toLocaleString()}</span>
            </div>
            {r.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={r.imageUrl}
                alt=""
                className="rounded max-h-48 w-full object-cover"
              />
            ) : null}
            <div className="text-sm whitespace-pre-wrap line-clamp-6">
              {r.text || "—"}
            </div>
            <div className="text-xs text-neutral-500">
              Platforms: {(r.targetPlatforms ?? []).join(", ") || "—"}
            </div>
          </div>
        ))}
        {!rows.length && (
          <div className="text-neutral-500">No posts yet.</div>
        )}
      </div>
    </div>
  );
}
