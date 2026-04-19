import { InlineKeyboard } from "grammy";
import { t } from "./i18n";
import type { LanguageCode } from "@/lib/ai/prompts";

export function postPreviewKeyboard(
  lang: LanguageCode,
  postId: string,
): InlineKeyboard {
  return new InlineKeyboard()
    .text(t(lang, "btn_regen_text"), `regen_text:${postId}`)
    .text(t(lang, "btn_regen_image"), `regen_image:${postId}`)
    .row()
    .text(t(lang, "btn_edit_prompt"), `edit_prompt:${postId}`)
    .row()
    .text(t(lang, "btn_schedule"), `schedule:${postId}`)
    .text(t(lang, "btn_publish"), `publish:${postId}`)
    .row()
    .text(t(lang, "btn_discard"), `discard:${postId}`);
}

export function platformPickerKeyboard(postId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("Telegram", `platform:telegram:${postId}`)
    .text("Instagram", `platform:instagram:${postId}`)
    .row()
    .text("Facebook", `platform:facebook:${postId}`)
    .text("X / Twitter", `platform:twitter:${postId}`)
    .row()
    .text("LinkedIn", `platform:linkedin:${postId}`);
}

export function languagePickerKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("English", "lang:en")
    .text("Русский", "lang:ru")
    .text("O'zbek", "lang:uz");
}

export function projectLanguagePickerKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("English", "projlang:en")
    .text("Русский", "projlang:ru")
    .text("O'zbek", "projlang:uz");
}
