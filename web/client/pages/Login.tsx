import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import Footer from "@/components/Footer";
import GGGLogo from "@/components/GGGLogo";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ email: "", password: "" });

  const { login, loginMutation } = useAuth();

  // Если пользователь попал на /login через ProtectedRoute или кнопку
  // «Оформить заказ» у гостя, возвращаем его на исходную страницу.
  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? "/";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login({ login: formData.email, password: formData.password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      console.error("Login error:", err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main className="flex-1 flex flex-col items-center pt-16 pb-12 px-4">
        <GGGLogo className="w-48 sm:w-56 mb-14" />

        <div className="w-full max-w-[375px]">
          <h1 className="text-2xl font-semibold text-gray-900 mb-6">{t("auth.loginTitle")}</h1>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder={t("auth.emailOrLogin", { defaultValue: "Email или логин" })}
              className="w-full px-4 py-3 rounded-xl bg-[#F0F0F0] border-0 text-base text-gray-800 placeholder-[#A09CAB] focus:outline-none focus:ring-2 focus:ring-[#260DC1]"
            />

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder={t("auth.password")}
                className="w-full px-4 py-3 pr-12 rounded-xl bg-[#F0F0F0] border-0 text-base text-gray-800 placeholder-[#A09CAB] focus:outline-none focus:ring-2 focus:ring-[#260DC1]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#A09CAB] hover:text-gray-600 transition-colors"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="w-full py-3.5 mt-2 bg-[#091D9E] text-white text-base font-semibold rounded-xl hover:bg-[#0a1a8a] transition-colors disabled:opacity-50"
            >
              {loginMutation.isPending ? t("auth.signingIn") : t("auth.signIn")}
            </button>

            {loginMutation.isError && (
              <p className="text-red-500 text-sm text-center mt-2">
                {t("auth.loginError")}
              </p>
            )}
          </form>

          <div className="mt-4 space-y-2">
            <Link
              to="/forgot-password"
              className="block text-sm text-gray-700 hover:text-[#091D9E] transition-colors"
            >
              {t("auth.forgotPassword")}
            </Link>
            <Link
              to="/register"
              className="block text-sm text-gray-700 hover:text-[#091D9E] transition-colors"
            >
              {t("auth.noAccount")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
