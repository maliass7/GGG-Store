import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import Footer from "@/components/Footer";
import GGGLogo from "@/components/GGGLogo";
import { forgotPasswordApi } from "../shared/api/auth.api";
import { useTranslation } from "react-i18next";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const { t } = useTranslation();

  const forgotPasswordMutation = useMutation({
    mutationFn: (email: string) => forgotPasswordApi({ email }),
    onSuccess: () => {
      toast.success(t("auth.resetLinkSent"));
    },
    onError: (error: any) => {
      console.error("Forgot password error:", error);
      toast.error(
        error?.response?.data?.message || t("auth.resetError")
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error(t("auth.emailRequired"));
      return;
    }
    forgotPasswordMutation.mutate(email);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main className="flex-1 flex flex-col items-center pt-16 pb-12 px-4">
        <GGGLogo className="w-48 sm:w-56 mb-14" />

        <div className="w-full max-w-[375px]">
          <h1 className="text-2xl font-semibold text-gray-900 mb-6">{t("auth.forgotTitle")}</h1>
          <p className="text-sm text-gray-600 mb-6">
            {t("auth.forgotHint")}
          </p>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("auth.email")}
              className="w-full px-4 py-3 rounded-xl bg-[#F0F0F0] border-0 text-base text-gray-800 placeholder-[#A09CAB] focus:outline-none focus:ring-2 focus:ring-[#260DC1]"
            />

            <button
              type="submit"
              disabled={forgotPasswordMutation.isPending}
              className="w-full py-3.5 mt-2 bg-[#091D9E] text-white text-base font-semibold rounded-xl hover:bg-[#0a1a8a] transition-colors disabled:opacity-50"
            >
              {forgotPasswordMutation.isPending ? t("auth.sending") : t("auth.sendLink")}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm text-gray-700 hover:text-[#091D9E] transition-colors inline-flex items-center"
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
