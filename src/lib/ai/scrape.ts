import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

export async function scrapeWebsite(url: string): Promise<string> {
  const resp = await fetch(url, {
    headers: { "user-agent": "SocialAgentBot/1.0 (+https://vercel.app)" },
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
  });
  if (!resp.ok) throw new Error(`fetch failed: ${resp.status}`);
  const html = await resp.text();
  const dom = new JSDOM(html, { url });
  const article = new Readability(dom.window.document).parse();
  const text = article?.textContent ?? dom.window.document.body.textContent ?? "";
  return text.replace(/\s+/g, " ").trim().slice(0, 8000);
}
