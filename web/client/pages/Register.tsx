import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import Footer from "@/components/Footer";
import GGGLogo from "@/components/GGGLogo";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { AxiosError } from "axios";

// ─── Клиентские правила (зеркалят RegisterDto на бэкенде) ───────────────────
const LOGIN_REGEX = /^[a-zA-Z0-9_]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{10,20}$/;
const PASSWORD_REGEX = /^(?=.*[a-zA-Z])(?=.*\d).+$/;

/**
 * Маска телефона в формате "+X (XXX) XXX-XX-XX" (итого 18 символов, 11 цифр).
 * Все нецифровые символы вырезаются, затем постепенно накладывается формат
 * по мере ввода — подходит и под backend PHONE_REGEX (цифры/пробелы/скобки/тире + опц. "+").
 */
function formatPhone(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";

  const country = digits[0];
  const rest = digits.slice(1);
  let result = `+${country}`;
  if (rest.length > 0) result += ` (${rest.slice(0, 3)}`;
  if (rest.length >= 3) result += `)`;
  if (rest.length > 3) result += ` ${rest.slice(3, 6)}`;
  if (rest.length > 6) result += `-${rest.slice(6, 8)}`;
  if (rest.length > 8) result += `-${rest.slice(8, 10)}`;
  return result;
}

type FieldErrors = Partial<{
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  login: string;
  password: string;
}>;

export default function Register() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { register, registerMutation } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    login: "",
    password: "",
  });

  const updateField = <K extends keyof typeof formData>(key: K, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    // Сбрасываем локальную ошибку поля при редактировании
    if (fieldErrors[key as keyof FieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};

    if (!formData.firstName.trim()) {
      errs.firstName = t("auth.errors.firstNameRequired", { defaultValue: "Введите имя" });
    }
    if (!formData.lastName.trim()) {
      errs.lastName = t("auth.errors.lastNameRequired", { defaultValue: "Введите фамилию" });
    }

    const email = formData.email.trim();
    if (!email) {
      errs.email = t("auth.errors.emailRequired", { defaultValue: "Введите email" });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = t("auth.errors.emailInvalid", { defaultValue: "Некорректный email" });
    }

    const phone = formData.phone.trim();
    const phoneDigits = phone.replace(/\D/g, "");
    if (!phone) {
      errs.phone = t("auth.errors.phoneRequired", { defaultValue: "Введите телефон" });
    } else if (phoneDigits.length < 11 || !PHONE_REGEX.test(phone)) {
      errs.phone = t("auth.errors.phoneInvalid", {
        defaultValue: "Введите телефон полностью, например +7 (999) 123-45-67",
      });
    }

    const login = formData.login.trim();
    if (login.length < 6) {
      errs.login = t("auth.errors.loginShort", {
        defaultValue: "Логин должен быть не менее 6 символов",
      });
    } else if (!LOGIN_REGEX.test(login)) {
      errs.login = t("auth.errors.loginChars", {
        defaultValue: "Только латинские буквы, цифры и _",
      });
    }

    if (formData.password.length < 8) {
      errs.password = t("auth.errors.passwordShort", {
        defaultValue: "Пароль должен быть не менее 8 символов",
      });
    } else if (!PASSWORD_REGEX.test(formData.password)) {
      errs.password = t("auth.errors.passwordWeak", {
        defaultValue: "Пароль должен содержать буквы и цифры",
      });
    }

    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      // Блокируем отправку — юзер увидит ошибки под инпутами
      return;
    }

    try {
      await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        username: formData.login.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      });
      navigate("/");
    } catch (err) {
      const axiosErr = err as AxiosError<{ message?: string | string[] }>;
      const msg = axiosErr.response?.data?.message;
      setError(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg || t("auth.registerError", { defaultValue: "Не удалось зарегистрироваться" }),
      );
    }
  };

  // Хелпер для классов инпутов: подсветка красным при ошибке
  const inputCls = (hasError: boolean) =>
    `w-full px-4 py-3 rounded-xl bg-[#F0F0F0] border-0 text-base text-gray-800 placeholder-[#A09CAB] focus:outline-none focus:ring-2 ${
      hasError ? "ring-2 ring-red-500 focus:ring-red-500" : "focus:ring-[#260DC1]"
    }`;

  const FieldError = ({ msg }: { msg?: string }) =>
    msg ? <p className="text-xs text-red-600 mt-1 ml-1">{msg}</p> : null;

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main className="flex-1 flex flex-col items-center pt-16 pb-12 px-4">
        <GGGLogo className="w-48 sm:w-56 mb-14" />

        <div className="w-full max-w-[375px]">
          <h1 className="text-2xl font-semibold text-gray-900 mb-6">{t("auth.registerTitle")}</h1>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => updateField("firstName", e.target.value)}
                placeholder={t("auth.firstName")}
                className={inputCls(!!fieldErrors.firstName)}
              />
              <FieldError msg={fieldErrors.firstName} />
            </div>

            <div>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => updateField("lastName", e.target.value)}
                placeholder={t("auth.lastName")}
                className={inputCls(!!fieldErrors.lastName)}
              />
              <FieldError msg={fieldErrors.lastName} />
            </div>

            <div>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder={t("auth.email")}
                className={inputCls(!!fieldErrors.email)}
              />
              <FieldError msg={fieldErrors.email} />
            </div>

            <div>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => updateField("phone", formatPhone(e.target.value))}
                placeholder={t("auth.phone", { defaultValue: "+7 (___) ___-__-__" })}
                maxLength={18}
                inputMode="tel"
                className={inputCls(!!fieldErrors.phone)}
              />
              <FieldError msg={fieldErrors.phone} />
            </div>

            <div>
              <input
                type="text"
                value={formData.login}
                onChange={(e) => updateField("login", e.target.value)}
                placeholder={t("auth.login")}
                className={inputCls(!!fieldErrors.login)}
              />
              <FieldError msg={fieldErrors.login} />
            </div>

            <div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  placeholder={t("auth.password")}
                  className={`${inputCls(!!fieldErrors.password)} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#A09CAB] hover:text-gray-600 transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <FieldError msg={fieldErrors.password} />
            </div>

            {error && (
              <p className="text-sm text-red-600 mt-1" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="w-full py-3.5 mt-2 bg-[#091D9E] text-white text-base font-semibold rounded-xl hover:bg-[#0a1a8a] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {registerMutation.isPending
                ? t("auth.registering", { defaultValue: "Регистрация..." })
                : t("auth.register")}
            </button>
          </form>

          <div className="mt-4">
            <Link
              to="/login"
              className="text-sm text-gray-700 hover:text-[#091D9E] transition-colors"
            >
              {t("auth.hasAccount")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
