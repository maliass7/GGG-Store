import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import Footer from "@/components/Footer";
import GGGLogo from "@/components/GGGLogo";
import { resetPasswordApi } from "../shared/api/auth.api";
import { useTranslation } from "react-i18next";

export default function ResetPassword() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!token) {
      toast.error(t("auth.invalidToken"));
    }
  }, [token, t]);

  const resetPasswordMutation = useMutation({
    mutationFn: (password: string) =>
      resetPasswordApi({ token: token as string, newPassword: password }),
    onSuccess: () => {
      toast.success(t("auth.resetSuccess"));
      navigate("/login");
    },
    onError: (error: any) => {
      console.error("Reset password error:", error);
      toast.error(
        error?.response?.data?.message || t("auth.saveError")
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error(t("auth.invalidToken"));
      return;
    }
    if (newPassword.length < 6) {
      toast.error(t("auth.passwordTooShort"));
      return;
    }
    resetPasswordMutation.mutate(newPassword);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main className="flex-1 flex flex-col items-center pt-16 pb-12 px-4">
        <GGGLogo className="w-48 sm:w-56 mb-14" />

        <div className="w-full max-w-[375px]">
          <h1 className="text-2xl font-semibold text-gray-900 mb-6">{t("auth.resetTitle")}</h1>

          {!token ? (
            <div className="text-center">
              <p className="text-red-500 mb-6">{t("auth.missingToken")}</p>
              <Link
                to="/forgot-password"
                className="text-sm text-[#091D9E] hover:underline"
              >
                {t("auth.requestNewLink")}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("auth.newPassword")}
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
                disabled={resetPasswordMutation.isPending}
                className="w-full py-3.5 mt-2 bg-[#091D9E] text-white text-base font-semibold rounded-xl hover:bg-[#0a1a8a] transition-colors disabled:opacity-50"
              >
                {resetPasswordMutation.isPending ? t("auth.saving") : t("auth.savePassword")}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm text-gray-700 hover:text-[#091D9E] transition-colors"
            >
              {t("auth.backToLogin")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
