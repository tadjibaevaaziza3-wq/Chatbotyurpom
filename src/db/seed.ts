import "dotenv/config";
import { db, schema } from "./client";

async function main() {
  const email = process.env.INITIAL_SUPER_ADMIN_EMAIL;
  if (!email) throw new Error("INITIAL_SUPER_ADMIN_EMAIL not set");

  await db
    .insert(schema.admins)
    .values({ email, name: "Super Admin", role: "super_admin" })
    .onConflictDoNothing();

  await db
    .insert(schema.pricingConfig)
    .values({})
    .onConflictDoNothing();

  // --- Flagship course: Vibecoding 101 ---
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  await db
    .insert(schema.courses)
    .values({
      slug: "vibecoding-101",
      title: "Vibecoding 101",
      subtitle:
        "Научитесь строить реальные продукты вместе с AI — в потоке, без выгорания.",
      description:
        "Vibecoding — это подход, где вы описываете намерение, а AI помогает писать код. За 6 недель вы пройдёте путь от идеи до рабочего продукта: освоите Claude Code, спроектируете агентов, настроите автоматизацию маркетинга и запустите свой первый курс или SaaS. Курс идёт в потоке с наставником, живыми созвонами и домашними заданиями, которые проверяет AI и ментор.",
      language: "ru",
      priceUsd: "249",
      durationWeeks: 6,
      outline: [
        {
          title: "Неделя 1 · Мышление vibecoder'а",
          lessons: [
            "Что такое vibecoding и где у него границы",
            "Настройка рабочего стэка: Claude Code, Cursor, Git",
            "Как описывать намерение, чтобы AI писал код, а не сочинения",
          ],
        },
        {
          title: "Неделя 2 · От идеи к MVP за выходные",
          lessons: [
            "Выбор ниши и валидация за 48 часов",
            "Прототип на Next.js + Neon + Vercel",
            "Первая публичная версия и сбор фидбека",
          ],
        },
        {
          title: "Неделя 3 · AI-агенты для бизнеса",
          lessons: [
            "Анатомия агента: память, инструменты, планирование",
            "Строим Telegram-бота-ассистента",
            "Агент для маркетинга: лидогенерация и follow-up",
          ],
        },
        {
          title: "Неделя 4 · Автоматизация маркетинга",
          lessons: [
            "Контент-машина: посты в RU/UZ/EN на автопилоте",
            "Landing-page, lead-capture и drip-последовательности",
            "Телеграм-воронка: от клика до записи на курс",
          ],
        },
        {
          title: "Неделя 5 · Запуск и масштабирование",
          lessons: [
            "Цены, тарифы, кредитная система",
            "Аналитика, когорты и LTV",
            "Партнёрки и реферальные потоки",
          ],
        },
        {
          title: "Неделя 6 · Демо-день и карьера",
          lessons: [
            "Публичная защита проекта",
            "Как продавать своё время как vibecoder",
            "Как вывести свой продукт в прибыль",
          ],
        },
      ],
      benefits: [
        "Работающий продукт в портфеле к концу курса",
        "Личный AI-ассистент, настроенный под ваши задачи",
        "Автоворонка: лендинг + бот + email-последовательность",
        "Живые созвоны с наставником каждую неделю",
        "Чат выпускников на всю жизнь",
      ],
      targetAudience:
        "Предприниматели, маркетологи и начинающие программисты, которые хотят запускать продукты быстрее с помощью AI.",
      brandVoice:
        "Живо, по-человечески, без жаргона. Технически точно, но без занудства. Эмодзи дозированно.",
      enrollmentUrl: `${appUrl}/courses/vibecoding-101#enroll`,
      status: "published",
    })
    .onConflictDoNothing({ target: schema.courses.slug });

  // eslint-disable-next-line no-console
  console.log("Seeded super admin + pricing config + Vibecoding 101 course");
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
