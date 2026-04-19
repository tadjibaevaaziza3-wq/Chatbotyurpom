import { Bot, InlineKeyboard } from "grammy";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { t } from "./i18n";
import { ensureUser } from "./users";
import { getState, setState, clearState, type BotState } from "./session";
import {
  languagePickerKeyboard,
  platformPickerKeyboard,
  postPreviewKeyboard,
  projectLanguagePickerKeyboard,
} from "./keyboards";
import { aiUserLimiter, allow, telegramUserLimiter } from "@/lib/rate-limit";
import { hasCredits } from "@/lib/usage";
import { inngest } from "@/inngest/client";
import type { LanguageCode } from "@/lib/ai/prompts";

function makeBot(): Bot {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN not set");
  return new Bot(token);
}

let _bot: Bot | null = null;
export function getBot(): Bot {
  if (_bot) return _bot;
  _bot = makeBot();
  registerHandlers(_bot);
  return _bot;
}

function registerHandlers(bot: Bot): void {
  // ---- middleware: ensure user + rate limit ----
  bot.use(async (ctx, next) => {
    if (!ctx.from) return;
    const user = await ensureUser(ctx.from);
    const limiter = telegramUserLimiter();
    if (!(await allow(limiter, user.id))) {
      await ctx.reply("Rate limit — slow down.");
      return;
    }
    ctx.user = user;
    await next();
  });

  // ---- /start ----
  bot.command("start", async (ctx) => {
    const user = ctx.user!;
    const lang = user.languagePreference as LanguageCode;
    if (user.approvalStatus === "approved") {
      await ctx.reply(
        t(lang, "start_approved", { name: user.firstName ?? "" }),
      );
    } else {
      await ctx.reply(
        t(lang, "start_pending", { name: user.firstName ?? "" }),
      );
    }
  });

  // ---- /help ----
  bot.command("help", async (ctx) => {
    const lang = ctx.user!.languagePreference as LanguageCode;
    await ctx.reply(t(lang, "help"));
  });

  // ---- /lang ----
  bot.command("lang", async (ctx) => {
    const lang = ctx.user!.languagePreference as LanguageCode;
    await ctx.reply(t(lang, "lang_prompt"), {
      reply_markup: languagePickerKeyboard(),
    });
  });

  bot.callbackQuery(/^lang:(ru|uz|en)$/, async (ctx) => {
    const chosen = ctx.match![1] as LanguageCode;
    await db
      .update(schema.users)
      .set({ languagePreference: chosen })
      .where(eq(schema.users.id, ctx.user!.id));
    await ctx.answerCallbackQuery();
    await ctx.reply(t(chosen, "lang_set"));
  });

  bot.callbackQuery(/^projlang:(ru|uz|en)$/, async (ctx) => {
    const chosen = ctx.match![1] as LanguageCode;
    const state = await getState(ctx.user!.telegramId);
    if (state.flow !== "newproject") {
      await ctx.answerCallbackQuery();
      return;
    }
    const draft = state.projectDraft ?? {};
    draft.defaultLanguage = chosen;
    const lang = ctx.user!.languagePreference as LanguageCode;
    await db.insert(schema.projects).values({
      userId: ctx.user!.id,
      name: draft.name ?? "Untitled",
      description: draft.description,
      websiteUrl: draft.websiteUrl,
      brandVoice: draft.brandVoice,
      targetAudience: draft.targetAudience,
      defaultLanguage: chosen,
    });
    await clearState(ctx.user!.telegramId);
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "project_wizard_done"));
  });

  // ---- /credits ----
  bot.command("credits", async (ctx) => {
    const lang = ctx.user!.languagePreference as LanguageCode;
    await ctx.reply(
      t(lang, "credits_remaining", {
        amount: Number(ctx.user!.creditsRemaining).toFixed(2),
      }),
    );
  });

  // ---- approval gate for everything below ----
  const requireApproved = async (ctx: MyContext, next: () => Promise<void>) => {
    if (ctx.user!.approvalStatus !== "approved") {
      const lang = ctx.user!.languagePreference as LanguageCode;
      await ctx.reply(t(lang, "not_approved"));
      return;
    }
    await next();
  };

  // ---- /newproject ----
  bot.command("newproject", async (ctx) => {
    await requireApproved(ctx, async () => {
      const lang = ctx.user!.languagePreference as LanguageCode;
      await setState(ctx.user!.telegramId, {
        flow: "newproject",
        step: "name",
        projectDraft: {},
      });
      await ctx.reply(t(lang, "project_wizard_name"));
    });
  });

  // ---- /projects ----
  bot.command("projects", async (ctx) => {
    await requireApproved(ctx, async () => {
      const rows = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.userId, ctx.user!.id))
        .orderBy(desc(schema.projects.createdAt));
      if (!rows.length) {
        await ctx.reply("No projects yet. Run /newproject.");
        return;
      }
      const kb = new InlineKeyboard();
      for (const p of rows) kb.text(p.name, `project:${p.id}`).row();
      await ctx.reply("Projects:", { reply_markup: kb });
    });
  });

  // ---- /newpost ----
  bot.command("newpost", async (ctx) => {
    await requireApproved(ctx, async () => {
      if (!(await hasCredits(ctx.user!.id))) {
        const lang = ctx.user!.languagePreference as LanguageCode;
        await ctx.reply(t(lang, "no_credits"));
        return;
      }
      const rows = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.userId, ctx.user!.id))
        .orderBy(desc(schema.projects.createdAt))
        .limit(10);
      if (!rows.length) {
        await ctx.reply("No projects yet. Run /newproject first.");
        return;
      }
      const kb = new InlineKeyboard();
      for (const p of rows) kb.text(p.name, `pickproject:${p.id}`).row();
      await ctx.reply("Pick a project for this post:", { reply_markup: kb });
    });
  });

  bot.callbackQuery(/^pickproject:(.+)$/, async (ctx) => {
    const projectId = ctx.match![1];
    await setState(ctx.user!.telegramId, {
      flow: "newpost",
      step: "platform",
      postDraft: { projectId },
    });
    await ctx.answerCallbackQuery();
    const lang = ctx.user!.languagePreference as LanguageCode;
    await ctx.reply(t(lang, "post_platform_pick"), {
      reply_markup: new InlineKeyboard()
        .text("Telegram", "np_platform:telegram")
        .text("Instagram", "np_platform:instagram")
        .row()
        .text("Facebook", "np_platform:facebook")
        .text("X", "np_platform:twitter")
        .row()
        .text("LinkedIn", "np_platform:linkedin"),
    });
  });

  bot.callbackQuery(
    /^np_platform:(telegram|instagram|facebook|twitter|linkedin)$/,
    async (ctx) => {
      const platform = ctx.match![1];
      const state = await getState(ctx.user!.telegramId);
      await setState(ctx.user!.telegramId, {
        ...state,
        step: "topic",
        postDraft: { ...state.postDraft, platform },
      });
      await ctx.answerCallbackQuery();
      const lang = ctx.user!.languagePreference as LanguageCode;
      await ctx.reply(t(lang, "post_topic_prompt"));
    },
  );

  // ---- scheduled list ----
  bot.command("scheduled", async (ctx) => {
    await requireApproved(ctx, async () => {
      const rows = await db
        .select()
        .from(schema.posts)
        .where(
          and(
            eq(schema.posts.userId, ctx.user!.id),
            eq(schema.posts.status, "scheduled"),
          ),
        )
        .orderBy(schema.posts.scheduledFor);
      if (!rows.length) {
        await ctx.reply("No scheduled posts.");
        return;
      }
      for (const p of rows) {
        await ctx.reply(
          `🕒 ${p.scheduledFor?.toISOString() ?? "?"}\n${p.text.slice(0, 200)}`,
          {
            reply_markup: new InlineKeyboard().text(
              "Cancel",
              `cancel_sched:${p.id}`,
            ),
          },
        );
      }
    });
  });

  bot.callbackQuery(/^cancel_sched:(.+)$/, async (ctx) => {
    const postId = ctx.match![1];
    await db
      .update(schema.posts)
      .set({ status: "cancelled" })
      .where(
        and(eq(schema.posts.id, postId), eq(schema.posts.userId, ctx.user!.id)),
      );
    await ctx.answerCallbackQuery({ text: "Cancelled" });
  });

  // ---- publish / schedule / regen / discard on preview ----
  bot.callbackQuery(/^publish:(.+)$/, async (ctx) => {
    const postId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    await db
      .update(schema.posts)
      .set({ status: "publishing" })
      .where(eq(schema.posts.id, postId));
    await inngest.send({
      name: "post/publish.requested",
      data: { postId },
    });
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "published_ok"));
  });

  bot.callbackQuery(/^discard:(.+)$/, async (ctx) => {
    const postId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    await db
      .update(schema.posts)
      .set({ status: "cancelled" })
      .where(eq(schema.posts.id, postId));
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "discarded"));
  });

  bot.callbackQuery(/^regen_text:(.+)$/, async (ctx) => {
    const postId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    if (!(await allow(aiUserLimiter(), ctx.user!.id))) {
      await ctx.answerCallbackQuery({ text: "Rate limit" });
      return;
    }
    await inngest.send({
      name: "post/regenerate_text.requested",
      data: { postId, chatId: ctx.chat!.id },
    });
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "regenerating_text"));
  });

  bot.callbackQuery(/^regen_image:(.+)$/, async (ctx) => {
    const postId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    await inngest.send({
      name: "post/regenerate_image.requested",
      data: { postId, chatId: ctx.chat!.id },
    });
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "regenerating_image"));
  });

  // ---- /courses — list published courses ----
  bot.command("courses", async (ctx) => {
    const lang = ctx.user!.languagePreference as LanguageCode;
    const rows = await db
      .select()
      .from(schema.courses)
      .where(eq(schema.courses.status, "published"))
      .orderBy(desc(schema.courses.createdAt))
      .limit(10);
    if (!rows.length) {
      await ctx.reply(t(lang, "courses_list_empty"));
      return;
    }
    const kb = new InlineKeyboard();
    for (const c of rows) {
      kb.text(`${c.title} — $${Number(c.priceUsd).toFixed(0)}`, `course:${c.id}`).row();
    }
    await ctx.reply(t(lang, "courses_list_title"), { reply_markup: kb });
  });

  bot.callbackQuery(/^course:(.+)$/, async (ctx) => {
    const courseId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    const [course] = await db
      .select()
      .from(schema.courses)
      .where(eq(schema.courses.id, courseId));
    if (!course) {
      await ctx.answerCallbackQuery({ text: "Not found" });
      return;
    }
    const kb = new InlineKeyboard().text("📝 Записаться", `enroll:${course.id}`);
    const body = [
      `*${course.title}*`,
      course.subtitle ?? "",
      "",
      course.description ?? "",
      "",
      `⏱ ${course.durationWeeks} недель · 💳 $${Number(course.priceUsd).toFixed(0)}`,
    ]
      .filter(Boolean)
      .join("\n");
    await ctx.answerCallbackQuery();
    await ctx.reply(body, { reply_markup: kb, parse_mode: "Markdown" });
  });

  // ---- /enroll (prompts for course if none selected) ----
  bot.command("enroll", async (ctx) => {
    const lang = ctx.user!.languagePreference as LanguageCode;
    await ctx.reply(t(lang, "enroll_no_course"));
  });

  bot.callbackQuery(/^enroll:(.+)$/, async (ctx) => {
    const courseId = ctx.match![1];
    const lang = ctx.user!.languagePreference as LanguageCode;
    await setState(ctx.user!.telegramId, {
      flow: "enroll",
      step: "name",
      enrollDraft: { courseId },
    });
    await ctx.answerCallbackQuery();
    await ctx.reply(t(lang, "enroll_ask_name"));
  });

  // ---- text messages drive wizards ----
  bot.on("message:text", async (ctx) => {
    const state = await getState(ctx.user!.telegramId);
    const lang = ctx.user!.languagePreference as LanguageCode;
    const text = ctx.message.text.trim();

    if (state.flow === "newproject") {
      await handleNewProjectStep(ctx, state, text, lang);
      return;
    }
    if (state.flow === "newpost" && state.step === "topic") {
      await handleNewPostTopic(ctx, state, text);
      return;
    }
    if (state.flow === "enroll") {
      await handleEnrollStep(ctx, state, text, lang);
      return;
    }
    // fallback
    await ctx.reply(t(lang, "help"));
  });
}

async function handleEnrollStep(
  ctx: MyContext,
  state: BotState,
  text: string,
  lang: LanguageCode,
): Promise<void> {
  const draft = state.enrollDraft ?? {};
  if (!draft.courseId) {
    await clearState(ctx.user!.telegramId);
    await ctx.reply(t(lang, "enroll_no_course"));
    return;
  }

  if (state.step === "name") {
    draft.name = text.slice(0, 120);
    await setState(ctx.user!.telegramId, {
      ...state,
      step: "email",
      enrollDraft: draft,
    });
    await ctx.reply(t(lang, "enroll_ask_email"));
    return;
  }

  if (state.step === "email") {
    if (text !== "-") draft.email = text.slice(0, 200);

    const [row] = await db
      .insert(schema.leads)
      .values({
        courseId: draft.courseId!,
        name: draft.name,
        email: draft.email,
        telegramId: ctx.user!.telegramId,
        telegramUsername: ctx.user!.telegramUsername,
        language: lang,
        source: "telegram",
      })
      .returning();

    await inngest.send({
      name: "marketing/lead.captured",
      data: { leadId: row.id },
    });

    await clearState(ctx.user!.telegramId);
    await ctx.reply(t(lang, "enroll_done"));
  }
}

async function handleNewProjectStep(
  ctx: MyContext,
  state: BotState,
  text: string,
  lang: LanguageCode,
): Promise<void> {
  const draft = state.projectDraft ?? {};
  switch (state.step) {
    case "name":
      draft.name = text.slice(0, 80);
      await setState(ctx.user!.telegramId, {
        ...state,
        step: "description",
        projectDraft: draft,
      });
      await ctx.reply(t(lang, "project_wizard_description"));
      return;
    case "description": {
      if (/^https?:\/\//i.test(text)) {
        draft.websiteUrl = text;
      } else {
        draft.description = text.slice(0, 2000);
      }
      await setState(ctx.user!.telegramId, {
        ...state,
        step: "brand",
        projectDraft: draft,
      });
      await ctx.reply(t(lang, "project_wizard_brand"));
      return;
    }
    case "brand":
      draft.brandVoice = text.slice(0, 200);
      await setState(ctx.user!.telegramId, {
        ...state,
        step: "audience",
        projectDraft: draft,
      });
      await ctx.reply(t(lang, "project_wizard_audience"));
      return;
    case "audience":
      draft.targetAudience = text.slice(0, 500);
      await setState(ctx.user!.telegramId, {
        ...state,
        step: "language",
        projectDraft: draft,
      });
      await ctx.reply(t(lang, "project_wizard_language"), {
        reply_markup: projectLanguagePickerKeyboard(),
      });
      return;
  }
}

async function handleNewPostTopic(
  ctx: MyContext,
  state: BotState,
  text: string,
): Promise<void> {
  const lang = ctx.user!.languagePreference as LanguageCode;
  const draft = state.postDraft ?? {};
  if (!draft.projectId || !draft.platform) return;

  // create the post row immediately; Inngest fills text/image
  const [post] = await db
    .insert(schema.posts)
    .values({
      projectId: draft.projectId,
      userId: ctx.user!.id,
      status: "draft",
      language: ctx.user!.languagePreference,
      text: "",
      targetPlatforms: [draft.platform],
    })
    .returning();

  await clearState(ctx.user!.telegramId);
  await ctx.reply(t(lang, "post_generating"));

  await inngest.send({
    name: "post/generate.requested",
    data: {
      postId: post.id,
      chatId: ctx.chat!.id,
      platform: draft.platform,
      topic: text,
    },
  });
}

// ---------- type augmentation ----------
import type { Context } from "grammy";
type UserRow = typeof schema.users.$inferSelect;
export interface MyContext extends Context {
  user?: UserRow;
}
declare module "grammy" {
  interface Context {
    user?: UserRow;
  }
}

export { postPreviewKeyboard, platformPickerKeyboard };
