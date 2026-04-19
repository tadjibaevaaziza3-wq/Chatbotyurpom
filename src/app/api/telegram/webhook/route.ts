import { NextResponse } from "next/server";
import { webhookCallback } from "grammy";
import { getBot } from "@/bot";

const SECRET_HEADER = "x-telegram-bot-api-secret-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  const got = req.headers.get(SECRET_HEADER);
  if (expected && got !== expected) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const handler = webhookCallback(getBot(), "std/http");
  return handler(req);
}

export async function GET() {
  return NextResponse.json({ ok: true, bot: "social-agent" });
}
