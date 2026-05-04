// ─── Zustand: настройки уведомлений ───────────────────────────────────────────
//
// 3 тумблера из модалки «Уведомления» в Настройках + кешированный Expo Push
// Token. Храним в AsyncStorage, чтобы значения переживали рестарт.
// Реальная регистрация прав/токена идёт через `usePushNotifications` hook.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStorage } from "../storage/async-storage";

export interface NotificationPrefs {
  /** Товар доставлен в ПВЗ. */
  deliveredToPvz: boolean;
  /** Заказ готов к выдаче. */
  readyForPickup: boolean;
  /** Просьба оставить отзыв после получения. */
  reviewRequest: boolean;
}

interface NotificationsState extends NotificationPrefs {
  /** Последний полученный Expo Push Token (для отправки на бэкенд). */
  expoPushToken: string | null;
  /** Системное разрешение на пуши (granted / denied / undetermined). */
  systemPermission: "granted" | "denied" | "undetermined";
  setPref: (key: keyof NotificationPrefs, value: boolean) => void;
  setExpoPushToken: (token: string | null) => void;
  setSystemPermission: (status: NotificationsState["systemPermission"]) => void;
}

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set) => ({
      deliveredToPvz: true,
      readyForPickup: true,
      reviewRequest: true,
      expoPushToken: null,
      systemPermission: "undetermined",
      setPref: (key, value) => set({ [key]: value } as Partial<NotificationsState>),
      setExpoPushToken: (token) => set({ expoPushToken: token }),
      setSystemPermission: (status) => set({ systemPermission: status }),
    }),
    {
      name: "notifications-prefs",
      storage: createJSONStorage(() => asyncStorage),
      // systemPermission не персистим — это всегда фактическое состояние ОС.
      partialize: (s) => ({
        deliveredToPvz: s.deliveredToPvz,
        readyForPickup: s.readyForPickup,
        reviewRequest: s.reviewRequest,
        expoPushToken: s.expoPushToken,
      }),
    },
  ),
);
