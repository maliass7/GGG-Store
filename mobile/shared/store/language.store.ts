// ─── Zustand: язык интерфейса ─────────────────────────────────────────────────
//
// Мобильный клиент пока не использует react-i18next — для parity с веб-сайтом
// нам сейчас достаточно хранить выбор пользователя локально и отображать его
// в профиле. Когда мы добавим i18n, переводы будут читать `lang` из этого
// стора через подписку.
//
// Список языков соответствует web `pages/Profile.tsx::LANGUAGES`.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStorage } from "../storage/async-storage";

export type LangCode = "ru" | "en" | "de" | "fr";

export interface LanguageOption {
  code: LangCode;
  flag: string;
  label: string;
  /** Подпись внутри пункта меню "Язык" — формат "🇷🇺 Русский". */
  shortLabel: string;
}

export const LANGUAGES: readonly LanguageOption[] = [
  { code: "ru", flag: "🇷🇺", label: "Русский", shortLabel: "🇷🇺 Русский" },
  { code: "en", flag: "🇬🇧", label: "English", shortLabel: "🇬🇧 English" },
  { code: "de", flag: "🇩🇪", label: "Deutsch", shortLabel: "🇩🇪 Deutsch" },
  { code: "fr", flag: "🇫🇷", label: "Français", shortLabel: "🇫🇷 Français" },
] as const;

interface LanguageState {
  lang: LangCode;
  setLang: (code: LangCode) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      lang: "ru",
      setLang: (code) => set({ lang: code }),
    }),
    {
      name: "language-storage",
      storage: createJSONStorage(() => asyncStorage),
    },
  ),
);

export function getLanguageOption(code: LangCode): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
