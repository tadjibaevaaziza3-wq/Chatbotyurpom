import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { inngest } from "../client";
import { getAdapter } from "@/lib/social/adapter";
import { ensureAdaptersRegistered } from "@/lib/social/registry";
import type { PlatformKey } from "@/lib/social/adapter";

export const publishPost = inngest.createFunction(
  { id: "publish-post", retries: 2 },
  { event: "post/publish.requested" },
  async ({ event, step }) => {
    ensureAdaptersRegistered();
    const { postId } = event.data;

    const ctx = await step.run("load", async () => {
      const [post] = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.id, postId));
      if (!post) throw new Error("post not found");
      const platforms = (post.targetPlatforms ?? []) as PlatformKey[];
      const accounts = platforms.length
        ? await db
            .select()
            .from(schema.socialAccounts)
            .where(
              and(
                eq(schema.socialAccounts.userId, post.userId),
                inArray(schema.socialAccounts.platform, platforms),
                eq(schema.socialAccounts.status, "active"),
              ),
            )
        : [];
      return { post, accounts };
    });

    const results: { platform: string; ok: boolean; error?: string }[] = [];

    for (const account of ctx.accounts) {
      const res = await step.run(`publish-${account.platform}`, async () => {
        try {
          const adapter = getAdapter(account.platform as PlatformKey);
          const out = await adapter.publish(account, {
            text: ctx.post.text,
            imageUrl: ctx.post.imageUrl,
            language: ctx.post.language,
          });
          await db.insert(schema.postPublications).values({
            postId,
            socialAccountId: account.id,
            platform: account.platform,
            status: "published",
            platformPostId: out.platformPostId,
            attemptedAt: new Date(),
            publishedAt: new Date(),
          });
          return { platform: account.platform, ok: true };
        } catch (err) {
          await db.insert(schema.postPublications).values({
            postId,
            socialAccountId: account.id,
            platform: account.platform,
            status: "failed",
            errorMessage: err instanceof Error ? err.message : String(err),
            attemptedAt: new Date(),
          });
          return {
            platform: account.platform,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      });
      results.push(res);
    }

    await step.run("finalize", async () => {
      const anyOk = results.some((r) => r.ok);
      const status = anyOk ? "published" : "failed";
      await db
        .update(schema.posts)
        .set({ status, publishedAt: anyOk ? new Date() : null })
        .where(eq(schema.posts.id, postId));
    });

    return { postId, results };
  },
);
