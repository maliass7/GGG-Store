// ─── Экран «Восстановление пароля» ───────────────────────────────────────────
//
// Дизайн — тот же минимализм, что на /login:
//   - заголовок и подсказка
//   - один email-инпут
//   - тёмная кнопка «Отправить»
//   - стрелка «Назад» в шапке
//
// Логика — реальный POST /auth/forgot-password (forgotPasswordApi из shared/api/auth.api).
// Если бэкенд недоступен или вернул ошибку — показываем красным текстом + Alert.
// На успех — Alert + router.replace('/login').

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

import { forgotPasswordApi } from "@/shared/api/auth.api";

const COLORS = {
  primaryText: "#000000",
  secondaryText: "#6b7280",
  inputBg: "#f1f2f6",
  inputPlaceholder: "#a0a0a0",
  buttonBg: "#1f2024",
  buttonText: "#ffffff",
  errorRed: "#d62e2e",
  successGreen: "#15803d",
  iconBack: "#0c0c0c",
};

// Простая email-валидация (одного `@` и точки уже достаточно для UX-фильтра).
function isLikelyEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setErrorMsg("Введите email");
      return;
    }
    if (!isLikelyEmail(trimmed)) {
      setErrorMsg("Похоже, это не email. Проверьте адрес.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);

    console.log("[ForgotPassword] payload:", { email: trimmed });

    try {
      const res = await forgotPasswordApi({ email: trimmed });
      const okMsg =
        res?.message ??
        "Если такой email зарегистрирован, мы отправили на него инструкцию по сбросу пароля.";
      setSuccessMsg(okMsg);
      Alert.alert("Готово", okMsg, [
        { text: "OK", onPress: () => router.replace("/login") },
      ]);
    } catch (err) {
      let message = "Не удалось отправить запрос. Попробуйте позже.";
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as
          | { message?: string | string[] }
          | undefined;
        const serverMsg = Array.isArray(data?.message)
          ? data.message.join("\n")
          : data?.message;

        if (!err.response) {
          message =
            "Нет связи с сервером. Проверьте интернет и адрес API в .env (EXPO_PUBLIC_API_URL).";
        } else if (status === 404) {
          // На некоторых бэкендах /auth/forgot-password не реализован —
          // сделаем мягкий fallback, чтобы не пугать пользователя 404.
          message =
            "Сервис восстановления пароля временно недоступен. Напишите в поддержку.";
        } else if (status === 400 && serverMsg) {
          message = serverMsg;
        } else if (serverMsg) {
          message = serverMsg;
        }
      }
      console.log("[ForgotPassword] error:", message, err);
      setErrorMsg(message);
      Alert.alert("Ошибка", message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardContainer}
      >
        {/* Шапка со стрелкой «Назад» */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/login");
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Назад"
          >
            <Ionicons name="chevron-back" size={26} color={COLORS.iconBack} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Восстановление пароля</Text>
          <Text style={styles.subtitle}>
            Введите email, который вы использовали при регистрации. Мы вышлем
            на него ссылку для сброса пароля.
          </Text>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={COLORS.inputPlaceholder}
                value={email}
                onChangeText={setEmail}
                editable={!isLoading}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                keyboardType="email-address"
                textContentType="emailAddress"
              />
            </View>

            {errorMsg ? (
              <Text style={styles.errorText}>{errorMsg}</Text>
            ) : null}
            {successMsg && !errorMsg ? (
              <Text style={styles.successText}>{successMsg}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color={COLORS.buttonText} />
              ) : (
                <Text style={styles.buttonText}>Отправить</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.replace("/login")}
              disabled={isLoading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.backLinkWrap}
            >
              <Text style={styles.backLink}>Вернуться ко входу</Text>
            </TouchableOpacity>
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

  // ── Шапка ──
  header: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Контент ──
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.primaryText,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.secondaryText,
    lineHeight: 22,
    marginBottom: 28,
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

  // ── Сообщения ──
  errorText: {
    color: COLORS.errorRed,
    fontSize: 14,
    fontWeight: "500",
    marginTop: 4,
    marginBottom: 8,
  },
  successText: {
    color: COLORS.successGreen,
    fontSize: 14,
    fontWeight: "500",
    marginTop: 4,
    marginBottom: 8,
  },

  // ── Кнопки ──
  button: {
    backgroundColor: COLORS.buttonBg,
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.buttonText,
  },
  backLinkWrap: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  backLink: {
    fontSize: 16,
    color: COLORS.primaryText,
    textDecorationLine: "underline",
  },
});
