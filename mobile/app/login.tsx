// ─── Экран входа (mobile) ─────────────────────────────────────────────────────
//
// Дизайн — гибрид «старого любимого» (минималистичный шаблон Expo) и настоящей
// логики из useAuth/Zustand:
//   - центрированный логотип GGG
//   - заголовок «Вход в аккаунт»
//   - два светло-серых rounded-инпута (пароль с toggle eye-icon)
//   - тёмная кнопка «Войти» (#1f2024) — как в старом шаблоне
//   - текстовые ссылки «Забыли пароль?» / «Регистрация»
//   - кнопка-ghost «Продолжить как гость» — пускает на /home без логина
//
// При ошибке от сервера — выводим сообщение красным над кнопкой «Войти» и
// дополнительно показываем Alert, чтобы пользователь точно понял, что не так.

import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { isAxiosError } from "axios";

import GGGLogo from "@/components/GGGLogo";
import { useAuth } from "@/hooks/useAuth";

// Палитра — как в старом шаблоне (минимализм: чёрный текст + светло-серые инпуты).
const COLORS = {
  primaryText: "#000000",
  inputBg: "#f1f2f6",
  inputPlaceholder: "#a0a0a0",
  buttonBg: "#1f2024",
  buttonText: "#ffffff",
  linkText: "#000000",
  errorRed: "#d62e2e",
  guestBorder: "#d1d5db",
  guestText: "#4b5563",
};

// ── Поле пароля с глазиком (как в старом шаблоне) ──────────────────────────
type PasswordInputProps = {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  editable?: boolean;
};

const PasswordInput = ({
  value,
  onChangeText,
  placeholder,
  editable = true,
}: PasswordInputProps) => {
  const [secure, setSecure] = useState(true);
  return (
    <View style={styles.inputContainer}>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.inputPlaceholder}
        secureTextEntry={secure}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        textContentType="password"
      />
      <TouchableOpacity
        style={styles.eyeButton}
        onPress={() => setSecure((s) => !s)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={secure ? "Показать пароль" : "Скрыть пароль"}
      >
        <Ionicons
          name={secure ? "eye-outline" : "eye-off-outline"}
          size={22}
          color={COLORS.inputPlaceholder}
        />
      </TouchableOpacity>
    </View>
  );
};

export default function LoginScreen() {
  const { loginMutation } = useAuth();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLoading = loginMutation.isPending;

  // ── Submit ──
  const handleSubmit = async () => {
    // Срезаем пробелы по краям — мобильные клавиатуры любят добавлять их и к логину,
    // и к паролю (autocomplete, вставка из менеджера). Бэкенд видит разницу → 401.
    const trimmedLogin = login.trim();
    const trimmedPassword = password.trim();

    if (!trimmedLogin || !trimmedPassword) {
      setErrorMsg("Введите email/логин и пароль");
      return;
    }
    setErrorMsg(null);

    // Диагностика: видим в Metro/Expo-логе, что именно улетает на бэкенд.
    // Если в логе login="User@mail.ru" вместо "user@mail.ru" — виновата клавиатура.
    const payload = { login: trimmedLogin, password: trimmedPassword };
    console.log("[LoginScreen] Login payload:", payload);

    try {
      await loginMutation.mutateAsync(payload);
      router.replace("/home");
    } catch (err) {
      // Доходчиво формируем сообщение об ошибке. И в красный текст под формой,
      // и дополнительно в Alert — чтобы наверняка увидел, ПОЧЕМУ не пускает.
      let message = "Не удалось войти. Проверьте подключение и попробуйте снова.";
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as
          | { message?: string | string[] }
          | undefined;
        const serverMsg = Array.isArray(data?.message)
          ? data.message.join("\n")
          : data?.message;

        if (status === 401) {
          message = serverMsg ?? "Неверный логин или пароль";
        } else if (status === 400) {
          message = serverMsg ?? "Некорректные данные";
        } else if (status === 404) {
          message = serverMsg ?? "Пользователь не найден";
        } else if (status && status >= 500) {
          message = "Сервер временно недоступен. Попробуйте позже.";
        } else if (!err.response) {
          message =
            "Нет связи с сервером. Проверьте интернет и адрес API в .env (EXPO_PUBLIC_API_URL).";
        } else if (serverMsg) {
          message = serverMsg;
        }
      }
      console.log("[LoginScreen] login error:", message, err);
      setErrorMsg(message);
      Alert.alert("Не удалось войти", message);
    }
  };

  // ── Forgot password → реальный экран ──
  const handleForgotPassword = () => {
    console.log("[LoginScreen] Forgot password pressed");
    router.push("/forgot-password");
  };

  // Гостевой вход — больше не нужен отдельной кнопкой: каталог открыт по умолчанию
  // (см. `app/index.tsx`), а auth спрашивается только на checkout/profile.

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardContainer}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Логотип GGG (компонент из проекта, без тяжёлых плашек/теней) */}
          <View style={styles.logoContainer}>
            <GGGLogo scale={2.2} />
          </View>

          {/* Заголовок */}
          <Text style={styles.title}>Вход в аккаунт</Text>

          {/* Форма */}
          <View style={styles.form}>
            {/* Логин */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Email или логин"
                placeholderTextColor={COLORS.inputPlaceholder}
                value={login}
                onChangeText={setLogin}
                editable={!isLoading}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                keyboardType="email-address"
                textContentType="username"
              />
            </View>

            {/* Пароль с глазиком */}
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              placeholder="Пароль"
              editable={!isLoading}
            />

            {/* Ошибка — красным текстом над кнопкой «Войти» */}
            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}

            {/* Кнопка Войти (тёмная, как в старом шаблоне) */}
            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color={COLORS.buttonText} />
              ) : (
                <Text style={styles.buttonText}>Войти</Text>
              )}
            </TouchableOpacity>

            {/* Текстовые ссылки — как в старом шаблоне */}
            <View style={styles.linksContainer}>
              <TouchableOpacity
                onPress={handleForgotPassword}
                disabled={isLoading}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.link}>Забыли пароль?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push("/register")}
                disabled={isLoading}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.link}>Регистрация</Text>
              </TouchableOpacity>
            </View>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },

  // ── Лого ──
  logoContainer: {
    alignItems: "center",
    marginBottom: 40,
  },

  // ── Заголовок ──
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: COLORS.primaryText,
    marginBottom: 24,
  },

  // ── Форма ──
  form: {
    width: "100%",
  },
  inputContainer: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 16,
    height: 56,
  },
  input: {
    flex: 1,
    height: "100%",
    fontSize: 16,
    color: COLORS.primaryText,
  },
  eyeButton: {
    padding: 8,
  },

  // ── Ошибка ──
  errorText: {
    color: COLORS.errorRed,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 8,
    fontWeight: "500",
  },

  // ── Основная кнопка ──
  button: {
    backgroundColor: COLORS.buttonBg,
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.buttonText,
  },

  // ── Ссылки ──
  linksContainer: {
    alignItems: "flex-start",
    gap: 16,
  },
  link: {
    fontSize: 16,
    color: COLORS.linkText,
  },
});
