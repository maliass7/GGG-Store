import { useState } from "react";
import { useTranslation } from "react-i18next";
import Layout from "@/components/Layout";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  ShoppingBag,
  Settings,
  HelpCircle,
  LogOut,
  Globe,
  Check,
  ChevronDown,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { deleteMyAccountApi } from "@/shared/api/users.api";

const LANGUAGES = [
  { code: "ru", flag: "🇷🇺" },
  { code: "en", flag: "🇬🇧" },
  { code: "de", flag: "🇩🇪" },
  { code: "fr", flag: "🇫🇷" },
] as const;

type LangCode = (typeof LANGUAGES)[number]["code"];

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [langOpen, setLangOpen] = useState(false);
  const currentLangCode = (i18n.language ?? "ru") as LangCode;
  const currentLang = LANGUAGES.find((l) => l.code === currentLangCode) ?? LANGUAGES[0];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      t("profile.deleteAccountConfirm", {
        defaultValue:
          "Вы уверены, что хотите навсегда удалить свой аккаунт? Это действие необратимо.",
      }),
    );
    if (!confirmed) return;

    try {
      setIsDeleting(true);
      await deleteMyAccountApi();
      logout();
      navigate("/");
    } catch (err) {
      console.error("Delete account failed", err);
      window.alert(
        t("profile.deleteAccountError", {
          defaultValue: "Не удалось удалить аккаунт. Попробуйте позже.",
        }),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSelectLanguage = (code: LangCode) => {
    i18n.changeLanguage(code);
    localStorage.setItem("app_language", code);
    setLangOpen(false);
  };

  const displayName =
    user?.publicName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.name ||
    t("profile.defaultUser");
  const firstLetter = displayName.charAt(0).toUpperCase();

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-4 md:px-20 py-6 md:py-10">
        <div className="max-w-2xl mx-auto space-y-6 md:space-y-8">
          {/* Profile Header */}
          <div className="bg-white rounded-lg p-6 md:p-8 dark:bg-zinc-900 transition-colors">
            <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6 text-center md:text-left">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  className="w-20 h-20 md:w-24 md:h-24 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-br from-ggg-purple-light to-ggg-purple-dark rounded-full flex items-center justify-center shrink-0">
                  <span className="text-3xl font-medium text-white">
                    {firstLetter}
                  </span>
                </div>
              )}
              <div className="min-w-0 w-full overflow-hidden">
                <h1 className="text-xl md:text-2xl font-medium text-ggg-gray-600 dark:text-white transition-colors truncate">
                  {displayName}
                </h1>
                <p className="text-sm md:text-base text-ggg-gray-400 dark:text-ggg-gray-300 transition-colors truncate max-w-full italic">
                  {user?.email || ""}
                </p>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
              <Link
                to="/favorites"
                className="bg-ggg-purple/10 rounded-lg p-5 md:p-6 hover:bg-ggg-purple/20 transition-colors"
              >
                <Heart className="w-8 h-8 text-ggg-purple mb-3 mx-auto md:mx-0" />
                <p className="text-sm text-ggg-gray-500 font-light dark:text-gray-300 transition-colors">
                  {t("profile.favorites")}
                </p>
                <p className="text-xl md:text-2xl font-medium text-ggg-gray-600 dark:text-white transition-colors">
                  {t("profile.goTo")}
                </p>
              </Link>
              <Link
                to="/profile/purchases"
                className="bg-ggg-blue/10 rounded-lg p-5 md:p-6 hover:bg-ggg-blue/20 transition-colors"
              >
                <ShoppingBag className="w-8 h-8 text-ggg-blue mb-3 mx-auto md:mx-0" />
                <p className="text-sm text-ggg-gray-500 font-light dark:text-gray-300 transition-colors">
                  {t("profile.purchases")}
                </p>
                <p className="text-xl md:text-2xl font-medium text-ggg-gray-600 dark:text-white transition-colors">
                  {t("profile.orderHistory")}
                </p>
              </Link>
            </div>
          </div>

          {/* Menu Options */}
          <div className="bg-white rounded-lg overflow-hidden dark:bg-zinc-900 transition-colors">
            {/* Settings */}
            <Link
              to="/settings"
              className="flex items-center justify-between p-6 hover:bg-ggg-gray-50 dark:hover:bg-zinc-800 transition-colors border-b border-ggg-gray-100 dark:border-zinc-800"
            >
              <div className="flex items-center gap-4">
                <Settings className="w-5 h-5 text-ggg-gray-500 dark:text-ggg-gray-200" />
                <span className="text-base text-ggg-gray-600 dark:text-white">
                  {t("profile.settings")}
                </span>
              </div>
            </Link>

            {/* Language */}
            <div className="border-b border-ggg-gray-100 dark:border-zinc-800">
              <button
                id="language-menu-btn"
                onClick={() => setLangOpen((prev) => !prev)}
                className="w-full flex items-center justify-between p-6 hover:bg-ggg-gray-50 dark:hover:bg-zinc-800 transition-colors text-left"
                aria-expanded={langOpen}
                aria-controls="language-dropdown"
              >
                <div className="flex items-center gap-4">
                  <Globe className="w-5 h-5 text-ggg-gray-500 dark:text-ggg-gray-200 shrink-0" />
                  <span className="text-base text-ggg-gray-600 dark:text-white">
                    {t("profile.language")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-ggg-gray-400 dark:text-zinc-400 select-none">
                    {currentLang.flag} {t(`lang.${currentLangCode}`)}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-ggg-gray-400 dark:text-zinc-400 transition-transform duration-200 ${
                      langOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {/* Language Dropdown */}
              <div
                id="language-dropdown"
                style={{
                  maxHeight: langOpen
                    ? `${LANGUAGES.length * 56}px`
                    : "0px",
                  opacity: langOpen ? 1 : 0,
                  overflow: "hidden",
                  transition: "max-height 0.25s ease, opacity 0.2s ease",
                }}
              >
                {LANGUAGES.map((lang, idx) => (
                  <button
                    key={lang.code}
                    id={`lang-option-${lang.code}`}
                    onClick={() => handleSelectLanguage(lang.code)}
                    className={`w-full flex items-center justify-between px-6 py-3 text-left transition-colors
                      hover:bg-ggg-gray-50 dark:hover:bg-zinc-800
                      ${
                        idx < LANGUAGES.length - 1
                          ? "border-b border-ggg-gray-100 dark:border-zinc-800"
                          : ""
                      }
                    `}
                  >
                    <div className="flex items-center gap-3 pl-9">
                      <span className="text-lg leading-none">{lang.flag}</span>
                      <span
                        className={`text-sm ${
                          currentLangCode === lang.code
                            ? "text-ggg-purple font-medium"
                            : "text-ggg-gray-600 dark:text-zinc-300"
                        }`}
                      >
                        {t(`lang.${lang.code}`)}
                      </span>
                    </div>
                    {currentLangCode === lang.code && (
                      <Check className="w-4 h-4 text-ggg-purple shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Help */}
            <Link
              to="/help"
              className="flex items-center justify-between p-6 hover:bg-ggg-gray-50 dark:hover:bg-zinc-800 transition-colors border-b border-ggg-gray-100 dark:border-zinc-800"
            >
              <div className="flex items-center gap-4">
                <HelpCircle className="w-5 h-5 text-ggg-gray-500 dark:text-ggg-gray-200" />
                <span className="text-base text-ggg-gray-600 dark:text-white">
                  {t("profile.help")}
                </span>
              </div>
            </Link>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-between p-5 md:p-6 hover:bg-ggg-gray-50 dark:hover:bg-zinc-800 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <LogOut className="w-5 h-5 text-ggg-gray-500 dark:text-ggg-gray-200" />
                <span className="text-base text-ggg-gray-600 dark:text-white">
                  {t("profile.logout")}
                </span>
              </div>
            </button>
          </div>

          {/* Delete account */}
          <button
            onClick={handleDeleteAccount}
            disabled={isDeleting}
            className="mt-6 w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl border border-red-600 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-5 h-5" />
            <span>
              {t("profile.deleteAccount", { defaultValue: "Удалить аккаунт" })}
            </span>
          </button>
        </div>
      </div>
    </Layout>
  );
}
