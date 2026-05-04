import { MapPin, Phone, Mail, Facebook, Twitter, Instagram, Rss } from "lucide-react";
import GGGLogo from "@/components/GGGLogo";
import { useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import { useAuthStore } from "@/shared/store/auth.store";
import { apiClient } from "@/shared/api/axios";
import { useTranslation } from "react-i18next";

export default function Footer() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));
  const inputRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // При клике неавторизованным — редирект на страницу входа
  const handleUnauthClick = () => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  };

  // Создаём тикет поддержки через POST /support/tickets
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const subject = inputRef.current?.value.trim();
    if (!subject || sending) return;

    setSending(true);
    setError(null);
    try {
      await apiClient.post("/support/tickets", { subject });
      if (inputRef.current) inputRef.current.value = "";
      setSent(true);
      setTimeout(() => setSent(false), 4000);
    } catch (err: any) {
      // Если уже есть открытый тикет — сообщаем об этом
      const msg = err?.response?.data?.message;
      setError(
        typeof msg === "string"
          ? msg
          : t("footer.supportError")
      );
      setTimeout(() => setError(null), 4000);
    } finally {
      setSending(false);
    }
  };

  return (
    <footer className="hidden lg:block bg-black text-white py-8">
      <div className="max-w-[1440px] mx-auto px-20">
        <div className="flex items-stretch justify-between gap-8">

          {/* Контактная информация */}
          <div className="flex flex-col gap-4 flex-1 border-r border-white pr-8 mt-4">
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-ggg-blue-light" />
              <span className="text-sm">{t("footer.address")}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-ggg-blue-light" />
              <span className="text-sm">{t("footer.phone")}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-ggg-blue-light" />
              <span className="text-sm">{t("footer.email")}</span>
            </div>
          </div>

          {/* Логотип и копирайт */}
          <div className="flex flex-col items-center gap-4 flex-1 border-r border-white px-8">
            <GGGLogo className="brightness-0 invert" />
            <p className="text-sm text-center">{t("footer.copyright")}</p>
            <div className="flex items-center gap-4 mt-4">
              <a href="#" className="text-white hover:text-ggg-blue-light transition-colors">
                <Facebook className="w-4 h-4" />
              </a>
              <a href="#" className="text-white hover:text-ggg-blue-light transition-colors">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="text-white hover:text-ggg-blue-light transition-colors">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="#" className="text-white hover:text-ggg-blue-light transition-colors">
                <Rss className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Секция поддержки — видна всем, активна только для авторизованных */}
          <div className="flex flex-col items-center gap-2 flex-1 pl-8">
            <h3 className="text-base font-semibold">{t("footer.support")}</h3>

            {/* При клике неавторизованным — редирект на /login */}
            <div
              onClick={handleUnauthClick}
              className={!isAuthenticated ? "cursor-pointer w-full" : "w-full"}
            >
              <form
                onSubmit={handleSubmit}
                className="bg-white rounded-full flex items-center px-6 py-4 gap-3 mt-2"
              >
                {/* Статусные состояния */}
                {sent ? (
                  <span className="flex-1 text-green-500 text-sm font-semibold text-center">
                    {t("footer.supportSent")}
                  </span>
                ) : error ? (
                  <span className="flex-1 text-red-500 text-xs font-semibold text-center">
                    {error}
                  </span>
                ) : (
                  <input
                    ref={inputRef}
                    name="supportMessage"
                    type="text"
                    disabled={!isAuthenticated || sending}
                    placeholder={
                      isAuthenticated
                        ? t("footer.supportPlaceholder")
                        : t("footer.supportLoginPrompt")
                    }
                    className="flex-1 text-ggg-gray-500 text-sm bg-transparent border-none outline-none placeholder-ggg-gray-500/55 font-semibold disabled:cursor-pointer"
                  />
                )}

                <button
                  type="submit"
                  disabled={!isAuthenticated || sending || sent}
                  className="bg-ggg-blue-light rounded-full p-3 disabled:opacity-50 disabled:cursor-pointer transition-opacity"
                >
                  {sending ? (
                    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="4" />
                      <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M0.5 8L15.5 1L11 16L8 9L0.5 8Z" fill="white" />
                    </svg>
                  )}
                </button>
              </form>
            </div>
          </div>

        </div>
      </div>
    </footer>
  );
}
