// ─── Экран регистрации (mobile) ────────────────────────────────────────────────
//
// Зеркалит веб-страницу Register.tsx:
//   - маска телефона +X (XXX) XXX-XX-XX
//   - клиентская валидация (те же правила, что в web: длина логина ≥6, пароль ≥8 + буквы+цифры, email, телефон 11 цифр)
//   - вывод ошибок под каждым полем (красный текст)
//   - после успешной регистрации → /home
//   - при ошибке API → Alert + текст над кнопкой

import React, { useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { isAxiosError } from 'axios';

import GGGLogo from '@/components/GGGLogo';
import { useAuth } from '@/hooks/useAuth';

// ── Цвета (как в login.tsx) ──────────────────────────────────────────────────
const COLORS = {
  primaryText: '#000000',
  inputBg: '#f1f2f6',
  inputBgError: '#fff0f0',
  inputPlaceholder: '#a0a0a0',
  buttonBg: '#1f2024',
  buttonText: '#ffffff',
  linkText: '#000000',
  errorRed: '#d62e2e',
  borderError: '#d62e2e',
};

// ── Регулярки — зеркало web/Register.tsx ─────────────────────────────────────
const LOGIN_REGEX = /^[a-zA-Z0-9_]+$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{10,20}$/;
const PASSWORD_REGEX = /^(?=.*[a-zA-Z])(?=.*\d).+$/;

/** Маска телефона: +X (XXX) XXX-XX-XX */
function formatPhone(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  const country = digits[0];
  const rest = digits.slice(1);
  let result = `+${country}`;
  if (rest.length > 0) result += ` (${rest.slice(0, 3)}`;
  if (rest.length >= 3) result += ')';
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

// ── Компонент поля пароля с глазиком ─────────────────────────────────────────
type PasswordInputProps = {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  editable?: boolean;
  hasError?: boolean;
};

const PasswordInput = ({
  value,
  onChangeText,
  placeholder,
  editable = true,
  hasError = false,
}: PasswordInputProps) => {
  const [secure, setSecure] = useState(true);
  return (
    <View
      style={[
        styles.inputContainer,
        hasError && styles.inputContainerError,
      ]}
    >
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
      >
        <Ionicons
          name={secure ? 'eye-outline' : 'eye-off-outline'}
          size={22}
          color={COLORS.inputPlaceholder}
        />
      </TouchableOpacity>
    </View>
  );
};

// ── Текст ошибки под полем ────────────────────────────────────────────────────
const FieldError = ({ msg }: { msg?: string }) =>
  msg ? <Text style={styles.fieldErrorText}>{msg}</Text> : null;

// ── Главный экран ─────────────────────────────────────────────────────────────
export default function RegisterScreen() {
  const { register, registerMutation } = useAuth();
  const isLoading = registerMutation.isPending;

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    login: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Обновление поля + сброс его ошибки при редактировании
  const updateField = <K extends keyof typeof formData>(
    key: K,
    value: string,
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key as keyof FieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  // Клиентская валидация (зеркало web)
  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};

    if (!formData.firstName.trim()) {
      errs.firstName = 'Введите имя';
    }
    if (!formData.lastName.trim()) {
      errs.lastName = 'Введите фамилию';
    }

    const email = formData.email.trim();
    if (!email) {
      errs.email = 'Введите email';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Некорректный email';
    }

    const phone = formData.phone.trim();
    const phoneDigits = phone.replace(/\D/g, '');
    if (!phone) {
      errs.phone = 'Введите телефон';
    } else if (phoneDigits.length < 11 || !PHONE_REGEX.test(phone)) {
      errs.phone = 'Введите телефон полностью, например +7 (999) 123-45-67';
    }

    const login = formData.login.trim();
    if (login.length < 6) {
      errs.login = 'Логин должен быть не менее 6 символов';
    } else if (!LOGIN_REGEX.test(login)) {
      errs.login = 'Только латинские буквы, цифры и _';
    }

    if (formData.password.length < 8) {
      errs.password = 'Пароль должен быть не менее 8 символов';
    } else if (!PASSWORD_REGEX.test(formData.password)) {
      errs.password = 'Пароль должен содержать буквы и цифры';
    }

    return errs;
  };

  const handleSubmit = async () => {
    setGlobalError(null);

    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return; // Останавливаем отправку

    try {
      await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        username: formData.login.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      });
      router.replace('/home');
    } catch (err) {
      let message = 'Не удалось зарегистрироваться. Попробуйте позже.';
      if (isAxiosError(err)) {
        const data = err.response?.data as
          | { message?: string | string[] }
          | undefined;
        const serverMsg = Array.isArray(data?.message)
          ? data.message.join('\n')
          : data?.message;

        if (err.response?.status === 409) {
          message =
            serverMsg ??
            'Пользователь с таким email, логином или телефоном уже существует';
        } else if (err.response?.status === 400) {
          message = serverMsg ?? 'Некорректные данные';
        } else if (!err.response) {
          message =
            'Нет связи с сервером. Проверьте интернет и адрес API в .env';
        } else if (serverMsg) {
          message = serverMsg;
        }
      }
      setGlobalError(message);
      Alert.alert('Ошибка регистрации', message);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="none"
        >
          {/* Логотип */}
          <View style={styles.logoContainer}>
            <GGGLogo scale={2.2} />
          </View>

          {/* Заголовок */}
          <Text style={styles.title}>Регистрация</Text>

          {/* Форма */}
          <View style={styles.form}>
            {/* Имя */}
            <View style={styles.fieldWrap}>
              <View
                style={[
                  styles.inputContainer,
                  !!fieldErrors.firstName && styles.inputContainerError,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="Имя"
                  placeholderTextColor={COLORS.inputPlaceholder}
                  value={formData.firstName}
                  onChangeText={(v) => updateField('firstName', v)}
                  editable={!isLoading}
                  autoCapitalize="words"
                  textContentType="givenName"
                />
              </View>
              <FieldError msg={fieldErrors.firstName} />
            </View>

            {/* Фамилия */}
            <View style={styles.fieldWrap}>
              <View
                style={[
                  styles.inputContainer,
                  !!fieldErrors.lastName && styles.inputContainerError,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="Фамилия"
                  placeholderTextColor={COLORS.inputPlaceholder}
                  value={formData.lastName}
                  onChangeText={(v) => updateField('lastName', v)}
                  editable={!isLoading}
                  autoCapitalize="words"
                  textContentType="familyName"
                />
              </View>
              <FieldError msg={fieldErrors.lastName} />
            </View>

            {/* Email */}
            <View style={styles.fieldWrap}>
              <View
                style={[
                  styles.inputContainer,
                  !!fieldErrors.email && styles.inputContainerError,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="E-mail"
                  placeholderTextColor={COLORS.inputPlaceholder}
                  value={formData.email}
                  onChangeText={(v) => updateField('email', v)}
                  editable={!isLoading}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />
              </View>
              <FieldError msg={fieldErrors.email} />
            </View>

            {/* Телефон с маской */}
            <View style={styles.fieldWrap}>
              <View
                style={[
                  styles.inputContainer,
                  !!fieldErrors.phone && styles.inputContainerError,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="+7 (___) ___-__-__"
                  placeholderTextColor={COLORS.inputPlaceholder}
                  value={formData.phone}
                  onChangeText={(v) => updateField('phone', formatPhone(v))}
                  editable={!isLoading}
                  keyboardType="phone-pad"
                  maxLength={18}
                  textContentType="telephoneNumber"
                />
              </View>
              <FieldError msg={fieldErrors.phone} />
            </View>

            {/* Логин */}
            <View style={styles.fieldWrap}>
              <View
                style={[
                  styles.inputContainer,
                  !!fieldErrors.login && styles.inputContainerError,
                ]}
              >
                <TextInput
                  style={styles.input}
                  placeholder="Логин"
                  placeholderTextColor={COLORS.inputPlaceholder}
                  value={formData.login}
                  onChangeText={(v) => updateField('login', v)}
                  editable={!isLoading}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="username"
                />
              </View>
              <FieldError msg={fieldErrors.login} />
            </View>

            {/* Пароль */}
            <View style={styles.fieldWrap}>
              <PasswordInput
                placeholder="Пароль"
                value={formData.password}
                onChangeText={(v) => updateField('password', v)}
                editable={!isLoading}
                hasError={!!fieldErrors.password}
              />
              <FieldError msg={fieldErrors.password} />
            </View>

            {/* Глобальная ошибка (от API) */}
            {globalError ? (
              <Text style={styles.globalErrorText}>{globalError}</Text>
            ) : null}

            {/* Кнопка регистрации */}
            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color={COLORS.buttonText} />
              ) : (
                <Text style={styles.buttonText}>Зарегистрироваться</Text>
              )}
            </TouchableOpacity>

            {/* Ссылка «Уже есть аккаунт?» */}
            <TouchableOpacity
              onPress={() => router.back()}
              disabled={isLoading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.link}>Уже есть аккаунт?</Text>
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
    backgroundColor: '#ffffff',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
  },

  // Лого
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },

  // Заголовок
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.primaryText,
    marginBottom: 24,
  },

  // Форма
  form: {
    width: '100%',
  },
  fieldWrap: {
    marginBottom: 12,
  },
  inputContainer: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inputContainerError: {
    backgroundColor: COLORS.inputBgError,
    borderColor: COLORS.borderError,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    color: COLORS.primaryText,
  },
  eyeButton: {
    padding: 8,
  },

  // Ошибка под полем
  fieldErrorText: {
    color: COLORS.errorRed,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },

  // Глобальная ошибка (API)
  globalErrorText: {
    color: COLORS.errorRed,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },

  // Кнопка
  button: {
    backgroundColor: COLORS.buttonBg,
    borderRadius: 16,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.buttonText,
  },

  // Ссылка
  link: {
    fontSize: 16,
    color: COLORS.linkText,
  },
});