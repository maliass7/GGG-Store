// ─── NotificationsModal ──────────────────────────────────────────────────────
// 3 свитча из ТЗ. Пишут в zustand-стор notifications.store (AsyncStorage).
// При включении ЛЮБОГО тумблера запрашиваем системные права через
// expo-notifications + получаем Expo Push Token и отправляем его на бэкенд.
// Если ОС отказала — показываем Alert и откатываем тумблер обратно.

import React from 'react';
import { Alert, Linking, Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ModalShell } from './ModalShell';
import type { ThemePalette } from '@/shared/store/theme.store';
import type { NotificationPrefs } from '@/shared/store/notifications.store';
import { useNotificationsStore } from '@/shared/store/notifications.store';
import { usePushNotifications } from '@/hooks/usePushNotifications';

type NotificationsStoreLike = NotificationPrefs & {
  setPref: (key: keyof NotificationPrefs, value: boolean) => void;
};

const ITEMS: readonly {
  key: keyof NotificationPrefs;
  title: string;
  sub: string;
}[] = [
  {
    key: 'deliveredToPvz',
    title: 'Товар доставлен в ПВЗ',
    sub: 'Пришлём уведомление, как только посылка будет в пункте выдачи.',
  },
  {
    key: 'readyForPickup',
    title: 'Заказ готов к выдаче',
    sub: 'Сообщим, когда можно забирать заказ.',
  },
  {
    key: 'reviewRequest',
    title: 'Просьба оставить отзыв',
    sub: 'После получения попросим поделиться впечатлениями о товаре.',
  },
];

function openSystemSettings() {
  if (Platform.OS === 'ios') {
    void Linking.openURL('app-settings:');
  } else {
    void Linking.openSettings();
  }
}

export const NotificationsModal = ({
  palette,
  prefs,
  onClose,
}: {
  palette: ThemePalette;
  prefs: NotificationsStoreLike;
  onClose: () => void;
}) => {
  const systemPermission = useNotificationsStore((s) => s.systemPermission);
  const { requestAndRegister, unregister } = usePushNotifications();

  const anyEnabled = ITEMS.some((i) => prefs[i.key]);

  const handleToggle = async (key: keyof NotificationPrefs, next: boolean) => {
    if (!next) {
      // Локально снимаем флаг.
      prefs.setPref(key, false);
      // Если все 3 выключены — снимаем токен с бэка, чтобы не слать пуши.
      const wouldRemainAny = ITEMS.some((i) => i.key !== key && prefs[i.key]);
      if (!wouldRemainAny) {
        await unregister();
      }
      return;
    }

    // Включение → проверяем системные права + регистрируем push-токен.
    const result = await requestAndRegister();
    if (result.ok) {
      prefs.setPref(key, true);
      return;
    }

    // Не удалось — показываем понятный Alert.
    if (result.reason === 'denied') {
      Alert.alert(
        'Уведомления отключены',
        'Разрешите push-уведомления в настройках устройства, чтобы получать сообщения о статусе заказов.',
        [
          { text: 'Отмена', style: 'cancel' },
          { text: 'В настройки', onPress: openSystemSettings },
        ],
      );
    } else if (result.reason === 'no-device') {
      Alert.alert(
        'Эмулятор не поддерживается',
        'Push-уведомления работают только на реальном устройстве.',
      );
    } else {
      Alert.alert(
        'Не удалось включить уведомления',
        result.message ?? 'Попробуйте ещё раз позже.',
      );
    }
  };

  const showDeniedBanner = anyEnabled && systemPermission === 'denied';

  return (
    <ModalShell palette={palette} title="Уведомления" onClose={onClose}>
      {showDeniedBanner ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: 'rgba(220,38,38,0.08)',
              borderColor: palette.danger,
            },
          ]}
        >
          <Ionicons name="warning-outline" size={18} color={palette.danger} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { color: palette.danger }]}>
              Системные уведомления выключены
            </Text>
            <Text style={[styles.bannerSub, { color: palette.textSub }]}>
              Тумблеры включены в приложении, но iOS/Android не доставит push,
              пока вы не разрешите их в настройках устройства.
            </Text>
            <Text
              onPress={openSystemSettings}
              style={[styles.bannerLink, { color: palette.accent }]}
            >
              Открыть настройки →
            </Text>
          </View>
        </View>
      ) : null}

      {ITEMS.map((item, idx) => (
        <View
          key={item.key}
          style={[
            styles.row,
            idx < ITEMS.length - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
            },
          ]}
        >
          <View style={styles.textCol}>
            <Text style={[styles.title, { color: palette.textMain }]}>
              {item.title}
            </Text>
            <Text style={[styles.sub, { color: palette.textSub }]}>{item.sub}</Text>
          </View>
          <Switch
            trackColor={{ false: palette.borderStrong, true: palette.accent }}
            thumbColor="#ffffff"
            ios_backgroundColor={palette.borderStrong}
            value={prefs[item.key]}
            onValueChange={(v) => {
              void handleToggle(item.key, v);
            }}
          />
        </View>
      ))}
    </ModalShell>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  textCol: { flex: 1, marginRight: 12 },
  title: { fontSize: 15, fontWeight: '500' },
  sub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 8,
  },
  bannerTitle: { fontSize: 13, fontWeight: '600' },
  bannerSub: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  bannerLink: { fontSize: 13, fontWeight: '600', marginTop: 6 },
});
