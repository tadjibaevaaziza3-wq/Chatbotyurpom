import type { LanguageCode } from "@/lib/ai/prompts";

type Dict = Record<string, string>;

const en: Dict = {
  start_pending: "Hi {name}! Your account is pending admin approval. You will be notified once approved.",
  start_approved: "Welcome back, {name}! Use /newpost to create content or /help for all commands.",
  not_approved: "Your account is not yet approved. Please wait for an admin.",
  help:
    "Commands:\n/newproject — create a project\n/projects — list projects\n/newpost — generate a post\n/scheduled — view scheduled posts\n/connect — connect a social account\n/accounts — connected accounts\n/credits — balance\n/lang — change language",
  lang_prompt: "Choose your language:",
  lang_set: "Language set to English.",
  no_credits:
    "You are out of credits. Contact the admin to top up your account.",
  project_wizard_name: "Project name?",
  project_wizard_description:
    "Paste your website URL, or describe your business in a few sentences.",
  project_wizard_brand: "Brand voice? (e.g. friendly, corporate, playful)",
  project_wizard_audience: "Target audience?",
  project_wizard_language: "Default post language?",
  project_wizard_done: "Project saved.",
  post_platform_pick: "Which platform is this post for?",
  post_topic_prompt: "What should this post be about? (Topic or brief.)",
  post_generating: "Generating your post…",
  post_ready: "Here is your draft:",
  regenerating_text: "Regenerating text…",
  regenerating_image: "Regenerating image…",
  scheduled_ok: "Scheduled for {when}.",
  published_ok: "Published.",
  discarded: "Draft discarded.",
  credits_remaining: "Credits remaining: ${amount}",
  error_generic: "Something went wrong. Please try again.",
  btn_regen_text: "🔁 Regenerate text",
  btn_regen_image: "🎨 Regenerate image",
  btn_edit_prompt: "✏️ Edit image prompt",
  btn_schedule: "📅 Schedule",
  btn_publish: "🚀 Publish now",
  btn_discard: "❌ Discard",
  courses_list_empty: "No courses are open right now. Check back soon!",
  courses_list_title: "Available courses:",
  enroll_ask_name: "Great! What name should we register you under?",
  enroll_ask_email:
    "Thanks! What email should we send the course materials to? (Send '-' to skip.)",
  enroll_no_course:
    "Please pick a course first. Use /courses to see the list.",
  enroll_done:
    "🎉 You're on the list! We'll send details to Telegram and email shortly.",
  enroll_cancelled: "Enrollment cancelled.",
};

const ru: Dict = {
  start_pending: "Привет, {name}! Ваш аккаунт ожидает одобрения администратора. Вы получите уведомление.",
  start_approved: "С возвращением, {name}! Используйте /newpost для создания поста или /help для списка команд.",
  not_approved: "Ваш аккаунт ещё не одобрен. Подождите администратора.",
  help:
    "Команды:\n/newproject — создать проект\n/projects — список проектов\n/newpost — сгенерировать пост\n/scheduled — запланированные посты\n/connect — подключить соцсеть\n/accounts — подключённые аккаунты\n/credits — баланс\n/lang — сменить язык",
  lang_prompt: "Выберите язык:",
  lang_set: "Язык установлен: Русский.",
  no_credits: "У вас закончились кредиты. Обратитесь к администратору для пополнения.",
  project_wizard_name: "Название проекта?",
  project_wizard_description:
    "Вставьте ссылку на сайт или опишите свой бизнес в нескольких предложениях.",
  project_wizard_brand: "Стиль бренда? (например, дружелюбный, корпоративный)",
  project_wizard_audience: "Целевая аудитория?",
  project_wizard_language: "Язык постов по умолчанию?",
  project_wizard_done: "Проект сохранён.",
  post_platform_pick: "Для какой платформы пост?",
  post_topic_prompt: "О чём пост? (Тема или бриф.)",
  post_generating: "Генерирую пост…",
  post_ready: "Ваш черновик:",
  regenerating_text: "Перегенерирую текст…",
  regenerating_image: "Перегенерирую изображение…",
  scheduled_ok: "Запланировано на {when}.",
  published_ok: "Опубликовано.",
  discarded: "Черновик удалён.",
  credits_remaining: "Осталось кредитов: ${amount}",
  error_generic: "Произошла ошибка. Попробуйте ещё раз.",
  btn_regen_text: "🔁 Перегенерировать текст",
  btn_regen_image: "🎨 Перегенерировать изображение",
  btn_edit_prompt: "✏️ Изменить промпт",
  btn_schedule: "📅 Запланировать",
  btn_publish: "🚀 Опубликовать",
  btn_discard: "❌ Удалить",
  courses_list_empty: "Сейчас нет открытых курсов. Загляните чуть позже!",
  courses_list_title: "Доступные курсы:",
  enroll_ask_name: "Отлично! На какое имя записать?",
  enroll_ask_email:
    "Спасибо! На какой email присылать материалы? (Отправьте '-', чтобы пропустить.)",
  enroll_no_course:
    "Сначала выберите курс. Команда /courses покажет список.",
  enroll_done:
    "🎉 Вы в списке! Скоро пришлём детали в Telegram и на email.",
  enroll_cancelled: "Запись отменена.",
};

const uz: Dict = {
  start_pending: "Salom, {name}! Akkauntingiz admin tasdiqlashini kutmoqda. Tasdiqlangach xabar olasiz.",
  start_approved: "Xush kelibsiz, {name}! Post yaratish uchun /newpost yoki yordam uchun /help dan foydalaning.",
  not_approved: "Akkauntingiz hali tasdiqlanmagan. Iltimos, adminni kuting.",
  help:
    "Buyruqlar:\n/newproject — loyiha yaratish\n/projects — loyihalar\n/newpost — post yaratish\n/scheduled — rejalashtirilgan postlar\n/connect — ijtimoiy tarmoqni ulash\n/accounts — ulangan akkauntlar\n/credits — balans\n/lang — tilni o'zgartirish",
  lang_prompt: "Tilni tanlang:",
  lang_set: "Til o'rnatildi: O'zbek.",
  no_credits: "Kreditlaringiz tugadi. To'ldirish uchun admin bilan bog'laning.",
  project_wizard_name: "Loyiha nomi?",
  project_wizard_description:
    "Veb-sayt havolasini yuboring yoki biznesingizni bir necha gapda tasvirlab bering.",
  project_wizard_brand: "Brend ohangi? (masalan: do'stona, korporativ)",
  project_wizard_audience: "Maqsadli auditoriya?",
  project_wizard_language: "Standart post tili?",
  project_wizard_done: "Loyiha saqlandi.",
  post_platform_pick: "Post qaysi platforma uchun?",
  post_topic_prompt: "Post nima haqida? (Mavzu yoki qisqa tavsif.)",
  post_generating: "Post tayyorlanmoqda…",
  post_ready: "Sizning qoralamangiz:",
  regenerating_text: "Matn qayta yaratilmoqda…",
  regenerating_image: "Rasm qayta yaratilmoqda…",
  scheduled_ok: "{when} uchun rejalashtirildi.",
  published_ok: "E'lon qilindi.",
  discarded: "Qoralama o'chirildi.",
  credits_remaining: "Qolgan kreditlar: ${amount}",
  error_generic: "Nimadir xato bo'ldi. Qaytadan urinib ko'ring.",
  btn_regen_text: "🔁 Matnni qayta yaratish",
  btn_regen_image: "🎨 Rasmni qayta yaratish",
  btn_edit_prompt: "✏️ Promptni o'zgartirish",
  btn_schedule: "📅 Rejalashtirish",
  btn_publish: "🚀 E'lon qilish",
  btn_discard: "❌ O'chirish",
  courses_list_empty: "Hozir ochiq kurslar yo'q. Keyinroq qayting!",
  courses_list_title: "Mavjud kurslar:",
  enroll_ask_name: "Ajoyib! Qaysi ism bilan ro'yxatga olaylik?",
  enroll_ask_email:
    "Rahmat! Materiallarni qaysi emailga yuboraylik? ('-' yuborsangiz o'tkazib yuboramiz.)",
  enroll_no_course:
    "Avval kursni tanlang. /courses buyrug'i ro'yxatni ko'rsatadi.",
  enroll_done:
    "🎉 Siz ro'yxatdasiz! Tez orada Telegram va emailga batafsil yuboramiz.",
  enroll_cancelled: "Ro'yxatga olish bekor qilindi.",
};

const TABLES: Record<LanguageCode, Dict> = { en, ru, uz };

export function t(
  lang: LanguageCode,
  key: keyof typeof en,
  vars?: Record<string, string | number>,
): string {
  const table = TABLES[lang] ?? en;
  let value = table[key] ?? en[key] ?? String(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

export function detectLanguageFromTelegram(code?: string): LanguageCode {
  if (!code) return "en";
  const c = code.toLowerCase();
  if (c.startsWith("ru")) return "ru";
  if (c.startsWith("uz")) return "uz";
  return "en";
}
