import type { PlatformAdapter, PreparedPost, PublishResult, SocialAccount } from "./adapter";

const TG_API = "https://api.telegram.org";

function token(): string {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN not set");
  return t;
}

async function call<T>(method: string, body: Record<string, unknown>): Promise<T> {
  const resp = await fetch(`${TG_API}/bot${token()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await resp.json()) as { ok: boolean; result?: T; description?: string };
  if (!json.ok) throw new Error(`telegram ${method}: ${json.description ?? "failed"}`);
  return json.result as T;
}

export const telegramAdapter: PlatformAdapter = {
  key: "telegram",
  async publish(
    account: SocialAccount,
    post: PreparedPost,
  ): Promise<PublishResult> {
    const chatId = account.platformAccountId;
    if (post.imageUrl) {
      const res = await call<{ message_id: number }>("sendPhoto", {
        chat_id: chatId,
        photo: post.imageUrl,
        caption: post.text.slice(0, 1024),
        parse_mode: "Markdown",
      });
      return { platformPostId: String(res.message_id) };
    }
    const res = await call<{ message_id: number }>("sendMessage", {
      chat_id: chatId,
      text: post.text,
      parse_mode: "Markdown",
      disable_web_page_preview: false,
    });
    return { platformPostId: String(res.message_id) };
  },
};
