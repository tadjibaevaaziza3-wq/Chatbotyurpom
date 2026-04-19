import { and, eq, lte } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { inngest } from "../client";

// Every minute, pick up any scheduled posts whose time has arrived.
export const schedulerTick = inngest.createFunction(
  { id: "scheduler-tick", retries: 1 },
  { cron: "* * * * *" },
  async ({ step }) => {
    const due = await step.run("find-due", async () => {
      return db
        .select()
        .from(schema.posts)
        .where(
          and(
            eq(schema.posts.status, "scheduled"),
            lte(schema.posts.scheduledFor, new Date()),
          ),
        )
        .limit(50);
    });

    for (const post of due) {
      await step.sendEvent("enqueue-publish", {
        name: "post/publish.requested",
        data: { postId: post.id },
      });
      await step.run(`mark-publishing-${post.id}`, async () => {
        await db
          .update(schema.posts)
          .set({ status: "publishing" })
          .where(eq(schema.posts.id, post.id));
      });
    }

    return { picked: due.length };
  },
);
