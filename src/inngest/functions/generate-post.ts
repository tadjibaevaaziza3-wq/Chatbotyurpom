import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { inngest } from "../client";
import { generateText } from "@/lib/ai/generate-text";
import { generateImage, PLATFORM_ASPECT } from "@/lib/ai/generate-image";
import { scrapeWebsite } from "@/lib/ai/scrape";
import { debitCredits, recordUsage, getPricingConfig } from "@/lib/usage";
import { getBot } from "@/bot";
import { postPreviewKeyboard } from "@/bot/keyboards";
import type { LanguageCode, Platform } from "@/lib/ai/prompts";

export const generatePost = inngest.createFunction(
  { id: "generate-post", retries: 2 },
  { event: "post/generate.requested" },
  async ({ event, step }) => {
    const { postId, chatId, platform, topic } = event.data;

    const ctx = await step.run("load-context", async () => {
      const [post] = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.id, postId));
      if (!post) throw new Error("post not found");
      const [project] = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, post.projectId));
      if (!project) throw new Error("project not found");
      return { post, project };
    });

    // Scrape website once if needed
    if (ctx.project.websiteUrl && !ctx.project.scrapedContext) {
      await step.run("scrape-website", async () => {
        try {
          const text = await scrapeWebsite(ctx.project.websiteUrl!);
          await db
            .update(schema.projects)
            .set({ scrapedContext: text })
            .where(eq(schema.projects.id, ctx.project.id));
          ctx.project.scrapedContext = text;
        } catch {
          // non-fatal
        }
      });
    }

    const textResult = await step.run("generate-text", async () => {
      const out = await generateText({
        language: ctx.post.language as LanguageCode,
        platform: platform as Platform,
        projectName: ctx.project.name,
        projectDescription: ctx.project.description,
        brandVoice: ctx.project.brandVoice,
        targetAudience: ctx.project.targetAudience,
        websiteContext: ctx.project.scrapedContext,
        userTopic: topic,
      });
      const pc = await getPricingConfig();
      const markup = Number(pc?.anthropicMarkupMultiplier ?? 2);
      const charged = out.costUsd * markup;
      await recordUsage({
        userId: ctx.post.userId,
        type: "text_generation",
        provider: "anthropic",
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        costUsd: charged,
        postId: ctx.post.id,
        metadata: { model: out.model, retried: out.retried },
      });
      await debitCredits(ctx.post.userId, charged);
      return out;
    });

    const imgResult = await step.run("generate-image", async () => {
      const aspect = PLATFORM_ASPECT[platform] ?? "1:1";
      const out = await generateImage({
        autoPromptFromPost: textResult.text,
        brandVoice: ctx.project.brandVoice,
        aspectRatio: aspect,
      });
      const pc = await getPricingConfig();
      const markup = Number(pc?.replicateMarkupMultiplier ?? 2);
      const charged = out.costUsd * markup;
      await recordUsage({
        userId: ctx.post.userId,
        type: "image_generation",
        provider: "replicate",
        costUsd: charged,
        postId: ctx.post.id,
        metadata: { model: out.model, prompt: out.prompt },
      });
      await debitCredits(ctx.post.userId, charged);
      return out;
    });

    await step.run("persist-post", async () => {
      await db
        .update(schema.posts)
        .set({
          text: textResult.text,
          imageUrl: imgResult.url,
          imagePrompt: imgResult.prompt,
          imageSource: "ai",
          status: "ready",
        })
        .where(eq(schema.posts.id, postId));
    });

    await step.run("send-preview", async () => {
      const bot = getBot();
      const [post] = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.id, postId));
      const kb = postPreviewKeyboard(post.language as LanguageCode, postId);
      if (post.imageUrl) {
        await bot.api.sendPhoto(chatId, post.imageUrl, {
          caption: post.text.slice(0, 1024),
          reply_markup: kb,
        });
      } else {
        await bot.api.sendMessage(chatId, post.text, { reply_markup: kb });
      }
    });

    return { postId, ok: true };
  },
);

export const regenerateText = inngest.createFunction(
  { id: "regenerate-text", retries: 2 },
  { event: "post/regenerate_text.requested" },
  async ({ event, step }) => {
    const { postId, chatId } = event.data;
    const ctx = await step.run("load", async () => {
      const [post] = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.id, postId));
      const [project] = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, post.projectId));
      return { post, project };
    });

    const platform = (ctx.post.targetPlatforms?.[0] ?? "telegram") as Platform;

    const out = await step.run("gen", async () => {
      return generateText({
        language: ctx.post.language as LanguageCode,
        platform,
        projectName: ctx.project.name,
        projectDescription: ctx.project.description,
        brandVoice: ctx.project.brandVoice,
        targetAudience: ctx.project.targetAudience,
        websiteContext: ctx.project.scrapedContext,
        avoidText: ctx.post.text,
      });
    });

    await step.run("save", async () => {
      const pc = await getPricingConfig();
      const charged = out.costUsd * Number(pc?.anthropicMarkupMultiplier ?? 2);
      await recordUsage({
        userId: ctx.post.userId,
        type: "text_generation",
        provider: "anthropic",
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        costUsd: charged,
        postId,
      });
      await debitCredits(ctx.post.userId, charged);
      await db
        .update(schema.posts)
        .set({
          text: out.text,
          regenerationCount: (ctx.post.regenerationCount ?? 0) + 1,
        })
        .where(eq(schema.posts.id, postId));
    });

    await step.run("send", async () => {
      const bot = getBot();
      const kb = postPreviewKeyboard(ctx.post.language as LanguageCode, postId);
      if (ctx.post.imageUrl) {
        await bot.api.sendPhoto(chatId, ctx.post.imageUrl, {
          caption: out.text.slice(0, 1024),
          reply_markup: kb,
        });
      } else {
        await bot.api.sendMessage(chatId, out.text, { reply_markup: kb });
      }
    });

    return { ok: true };
  },
);

export const regenerateImage = inngest.createFunction(
  { id: "regenerate-image", retries: 2 },
  { event: "post/regenerate_image.requested" },
  async ({ event, step }) => {
    const { postId, chatId, userPrompt } = event.data;
    const ctx = await step.run("load", async () => {
      const [post] = await db
        .select()
        .from(schema.posts)
        .where(eq(schema.posts.id, postId));
      const [project] = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, post.projectId));
      return { post, project };
    });
    const platform = (ctx.post.targetPlatforms?.[0] ?? "telegram") as string;
    const aspect = PLATFORM_ASPECT[platform] ?? "1:1";

    const out = await step.run("gen", async () =>
      generateImage({
        userPrompt,
        autoPromptFromPost: userPrompt ? undefined : ctx.post.text,
        brandVoice: ctx.project.brandVoice,
        aspectRatio: aspect,
      }),
    );

    await step.run("save", async () => {
      const pc = await getPricingConfig();
      const charged = out.costUsd * Number(pc?.replicateMarkupMultiplier ?? 2);
      await recordUsage({
        userId: ctx.post.userId,
        type: "image_generation",
        provider: "replicate",
        costUsd: charged,
        postId,
      });
      await debitCredits(ctx.post.userId, charged);
      await db
        .update(schema.posts)
        .set({ imageUrl: out.url, imagePrompt: out.prompt })
        .where(eq(schema.posts.id, postId));
    });

    await step.run("send", async () => {
      const bot = getBot();
      const kb = postPreviewKeyboard(ctx.post.language as LanguageCode, postId);
      await bot.api.sendPhoto(chatId, out.url, {
        caption: ctx.post.text.slice(0, 1024),
        reply_markup: kb,
      });
    });

    return { ok: true };
  },
);
