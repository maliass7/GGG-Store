// ─── usePushNotifications ────────────────────────────────────────────────────
//
// Реальная интеграция expo-notifications. Хук:
//  • Запрашивает системные права (Notifications.requestPermissionsAsync).
//  • Получает Expo Push Token (Notifications.getExpoPushTokenAsync).
//  • Отправляет токен на бэкенд (PATCH /users/me { expoPushToken }).
//  • Кеширует токен в zustand-сторе и больше не дёргает сервер, пока он
//    не изменился.
//
// Используется как императивный хук в UI: `requestAndRegister()` зовётся
// при активации любого тумблера в `NotificationsModal`. Если ОС отказала,
// возвращаем результат чтобы UI смог показать Alert.
//
// Поведение работает только на реальных устройствах. На симуляторах /
// эмуляторах `getExpoPushTokenAsync` бросит ошибку, мы её аккуратно ловим.

import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

import { useAuthStore } from '@/shared/store/auth.store';
import { useNotificationsStore } from '@/shared/store/notifications.store';
import { updateProfileApi } from '@/shared/api/users.api';

// Expo Go (SDK 53+) больше не поддерживает remote push: вызов
// `getExpoPushTokenAsync` рушит JS-движок красной ошибкой. Определяем
// окружение через `Constants.appOwnership === 'expo'` и в этом случае
// мягко деградируем: локальные настройки (свитчи) работают, но реальный
// токен не получаем. На development build / standalone APK поле
// `appOwnership` будет 'standalone' либо undefined — там поведение полное.
const IS_EXPO_GO = Constants.appOwnership === 'expo';

// Глобальный handler — показывать пуши, когда приложение в фокусе.
// В Expo Go SDK 53 вызов ЛЮБОГО Notifications API на верхнем уровне
// (вне функции) триггерит DevicePushTokenAutoRegistration-краш ещё до
// маунта компонента. Поэтому handler регистрируем только в полноценных
// dev/standalone сборках.
if (!IS_EXPO_GO) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export type RegisterResult =
  | { ok: true; token: string | null }
  | { ok: false; reason: 'denied' | 'no-device' | 'no-project-id' | 'error'; message?: string };

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'default',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#7c3aed',
  });
}

export function usePushNotifications() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const setSystemPermission = useNotificationsStore((s) => s.setSystemPermission);
  const setExpoPushToken = useNotificationsStore((s) => s.setExpoPushToken);
  const cachedToken = useNotificationsStore((s) => s.expoPushToken);
  const cachedTokenRef = useRef(cachedToken);
  cachedTokenRef.current = cachedToken;

  // При маунте — синхронизируем фактическое состояние прав ОС в стор,
  // чтобы UI сразу мог показать предупреждение если они denied.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { status } = await Notifications.getPermissionsAsync();
        if (!cancelled) setSystemPermission(status as 'granted' | 'denied' | 'undetermined');
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setSystemPermission]);

  const requestAndRegister = useCallback(async (): Promise<RegisterResult> => {
    // 1. Только реальные устройства поддерживают push.
    if (!Device.isDevice) {
      return { ok: false, reason: 'no-device' };
    }

    // 2. Канал для Android (обязательно ДО запроса прав).
    await ensureAndroidChannel();

    // 3. Системные права.
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (existing.status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    setSystemPermission(finalStatus as 'granted' | 'denied' | 'undetermined');
    if (finalStatus !== 'granted') {
      return { ok: false, reason: 'denied' };
    }

    // 3.5. Если запущены под Expo Go — getExpoPushTokenAsync крашится.
    //      Тумблеры остаются включёнными, но реального токена нет.
    //      Полная функциональность доступна в development build / standalone.
    if (IS_EXPO_GO) {
      console.warn(
        '[push] Push notifications are not supported in Expo Go. ' +
          'Use a development build (npx expo prebuild + run-android/ios) ' +
          'to test real push tokens.',
      );
      return { ok: true, token: null };
    }

    // 4. Expo Push Token — нужен projectId из app.json (extra.eas.projectId)
    //    или EAS metadata. Если он не сконфигурирован, на dev-сборках Expo
    //    подхватит его сам, иначе бросит ошибку.
    const easExtra = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas;
    const projectId: string | undefined =
      typeof easExtra?.projectId === 'string' ? easExtra.projectId : undefined;
    let token: string;
    try {
      const tokenData = projectId
        ? await Notifications.getExpoPushTokenAsync({ projectId })
        : await Notifications.getExpoPushTokenAsync();
      token = tokenData.data;
    } catch (err) {
      return {
        ok: false,
        reason: 'error',
        message: err instanceof Error ? err.message : 'Не удалось получить push-токен',
      };
    }

    // 5. Сохраняем в стор + отправляем на бэкенд (если юзер залогинен и
    //    токен поменялся — иначе зря дёргать API не будем).
    setExpoPushToken(token);
    if (accessToken && token !== cachedTokenRef.current) {
      try {
        await updateProfileApi({ expoPushToken: token });
      } catch (err) {
        // Бэкенд может ещё не уметь expoPushToken — не валим UX.
        if (__DEV__) {
          console.warn('[push] failed to save token on backend', err);
        }
      }
    }

    return { ok: true, token };
  }, [accessToken, setExpoPushToken, setSystemPermission]);

  // Снять токен с пользователя на бэкенде (например, при выключении всех
  // уведомлений). Локально оставляем — вернёмся к нему, если опять включат.
  const unregister = useCallback(async () => {
    if (accessToken) {
      try {
        await updateProfileApi({ expoPushToken: null });
      } catch {
        // ignore
      }
    }
  }, [accessToken]);

  return { requestAndRegister, unregister };
}
