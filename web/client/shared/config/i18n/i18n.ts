import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import ru from "./locales/ru.json";
import en from "./locales/en.json";
import de from "./locales/de.json";
import fr from "./locales/fr.json";

const SUPPORTED_LANGS = ["ru", "en", "de", "fr"] as const;
type SupportedLang = (typeof SUPPORTED_LANGS)[number];

function getStoredLang(): SupportedLang {
  const saved = localStorage.getItem("app_language") as SupportedLang | null;
  return saved && (SUPPORTED_LANGS as readonly string[]).includes(saved)
    ? saved
    : "ru";
}

i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    en: { translation: en },
    de: { translation: de },
    fr: { translation: fr },
  },
  lng: getStoredLang(),
  fallbackLng: "ru",
  interpolation: {
    // React already escapes by default
    escapeValue: false,
  },
});

export default i18n;
