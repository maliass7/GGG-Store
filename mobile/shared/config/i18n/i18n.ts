// ─── i18next-инициализация для мобильного клиента ────────────────────────────
//
// Зеркало web `apps/web/client/shared/config/i18n/i18n.ts`. Словари — те же
// JSON-файлы, что и на вебе (скопированы локально, чтобы не зависеть от
// относительных путей за пределами expo-проекта).
//
// Источник истины для текущего языка — Zustand-стор `useLanguageStore`.
// `bootstrapI18n` вызывается один раз в `_layout.tsx` и подписывается на
// изменения стора, чтобы `i18n.changeLanguage` вызывался при каждом setLang.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import ru from "./locales/ru.json";
import en from "./locales/en.json";
import de from "./locales/de.json";
import fr from "./locales/fr.json";
import { useLanguageStore, type LangCode } from "@/shared/store/language.store";

const SUPPORTED_LANGS: readonly LangCode[] = ["ru", "en", "de", "fr"];

let initialized = false;

export function bootstrapI18n(): void {
  if (initialized) return;
  initialized = true;

  const initialLang = useLanguageStore.getState().lang;

  void i18n.use(initReactI18next).init({
    resources: {
      ru: { translation: ru },
      en: { translation: en },
      de: { translation: de },
      fr: { translation: fr },
    },
    lng: SUPPORTED_LANGS.includes(initialLang) ? initialLang : "ru",
    fallbackLng: "ru",
    interpolation: {
      // React Native сам экранирует, как и web-React.
      escapeValue: false,
    },
    compatibilityJSON: "v4",
  });

  // Реактивная синхронизация: меняется lang в zustand → меняется i18n.
  useLanguageStore.subscribe((state, prev) => {
    if (state.lang !== prev.lang) {
      void i18n.changeLanguage(state.lang);
    }
  });
}

export default i18n;
