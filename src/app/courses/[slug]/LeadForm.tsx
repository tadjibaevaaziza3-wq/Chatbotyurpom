"use client";

import { useState } from "react";

interface Props {
  courseId: string;
  courseSlug: string;
}

export function LeadForm({ courseId, courseSlug }: Props) {
  const [state, setState] = useState<"idle" | "loading" | "ok" | "err">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("loading");
    setError(null);
    const fd = new FormData(e.currentTarget);
    const params = new URLSearchParams(window.location.search);
    const payload = {
      courseId,
      courseSlug,
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      telegramUsername: String(fd.get("telegram") ?? ""),
      language: String(fd.get("language") ?? "ru"),
      utmSource: params.get("utm_source") ?? undefined,
      utmMedium: params.get("utm_medium") ?? undefined,
      utmCampaign: params.get("utm_campaign") ?? undefined,
      referrer: typeof document !== "undefined" ? document.referrer : undefined,
    };
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error ?? "Ошибка отправки");
      }
      setState("ok");
    } catch (err) {
      setError((err as Error).message);
      setState("err");
    }
  }

  if (state === "ok") {
    return (
      <div className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 p-6 text-emerald-100">
        Спасибо! Мы получили вашу заявку и пришлём первое письмо в течение
        нескольких минут.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <Input name="name" label="Имя" required />
        <Input name="email" label="Email" type="email" required />
        <Input name="phone" label="Телефон" />
        <Input name="telegram" label="Telegram (@username)" />
      </div>
      <div>
        <label className="block text-xs uppercase tracking-wider text-neutral-400">
          Язык общения
        </label>
        <select
          name="language"
          defaultValue="ru"
          className="mt-1 w-full rounded-md bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm"
        >
          <option value="ru">Русский</option>
          <option value="uz">O'zbek</option>
          <option value="en">English</option>
        </select>
      </div>
      {error && (
        <div className="rounded-md bg-red-900/40 border border-red-700 p-3 text-sm text-red-100">
          {error}
        </div>
      )}
      <button
        type="submit"
        disabled={state === "loading"}
        className="w-full rounded-lg bg-indigo-500 hover:bg-indigo-400 px-5 py-3 text-sm font-medium disabled:opacity-50"
      >
        {state === "loading" ? "Отправляем…" : "Записаться на курс"}
      </button>
    </form>
  );
}

function Input({
  name,
  label,
  type = "text",
  required = false,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs uppercase tracking-wider text-neutral-400">
        {label}
      </label>
      <input
        name={name}
        type={type}
        required={required}
        className="mt-1 w-full rounded-md bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm focus:outline-none focus:border-indigo-400"
      />
    </div>
  );
}
