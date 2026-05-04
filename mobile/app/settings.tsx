import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { useAuth } from '@/hooks/useAuth';
import CartTabItem from '@/components/CartTabItem';
import {
  addAddressApi,
  addCardApi,
  deleteAddressApi,
  deleteCardApi,
  setDefaultAddressApi,
  setDefaultCardApi,
  updateProfileApi,
  type UpdateProfileDto,
} from '@/shared/api/users.api';
import { uploadFileApi, type LocalFile } from '@/shared/api/files.api';
import { useAuthStore } from '@/shared/store/auth.store';
import { useNotificationsStore } from '@/shared/store/notifications.store';
import {
  usePalette,
  useThemeStore,
  type ThemeMode,
  type ThemePalette,
} from '@/shared/store/theme.store';

// Helper-компоненты экрана Настроек (редактируемая строка, модалки).
import { EditableRow } from '@/components/settings/EditableRow';
import { NotificationsModal } from '@/components/settings/NotificationsModal';
import { ThemeModal } from '@/components/settings/ThemeModal';
import { CardModal } from '@/components/settings/CardModal';
import { AddressModal } from '@/components/settings/AddressModal';

// ─── Компонент нижней навигации ───────────────────────────────────────────────
const TabBarItem = ({
  iconName,
  label,
  isActive,
  onPress,
  palette,
}: {
  iconName: keyof typeof Ionicons.glyphMap;
  label: string;
  isActive?: boolean;
  onPress?: () => void;
  palette: ThemePalette;
}) => (
  <TouchableOpacity
    style={tabStyles.navItem}
    onPress={onPress}
  >
    <Ionicons
      name={iconName}
      size={24}
      color={isActive ? palette.accent : palette.textSubtle}
    />
    <Text
      style={[
        tabStyles.navLabel,
        { color: isActive ? palette.accent : palette.textSubtle },
        isActive && tabStyles.navLabelActive,
      ]}
    >
      {label}
    </Text>
  </TouchableOpacity>
);

// ─── Типы модалок ─────────────────────────────────────────────────────────────
type ActiveModal = null | 'card' | 'address' | 'notifications' | 'theme';
type ModalView = 'list' | 'add';

function detectCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Visa';
  if (digits.startsWith('5')) return 'Mastercard';
  if (digits.startsWith('2')) return 'MIR';
  return 'Card';
}

function themeModeLabel(mode: ThemeMode): string {
  if (mode === 'light') return 'Светлая';
  if (mode === 'dark') return 'Тёмная';
  return 'Системная';
}

function extractApiError(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    const data = err.response?.data as { message?: string | string[] } | undefined;
    if (Array.isArray(data?.message)) return data.message.join('\n');
    if (typeof data?.message === 'string') return data.message;
  }
  return fallback;
}

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = usePalette();
  const themeMode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setMode);
  const { user } = useAuth();

  // Редактируемые поля профиля.
  const [publicName, setPublicName] = useState(user?.publicName ?? '');
  const [editingKey, setEditingKey] = useState<keyof UpdateProfileDto | null>(null);

  useEffect(() => {
    setPublicName(user?.publicName ?? '');
  }, [
    user?.id,
    user?.publicName,
  ]);

  const displayName =
    user?.publicName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.name ||
    user?.email ||
    'Пользователь';
  const firstLetter = displayName.charAt(0).toUpperCase();

  // Модалки.
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [modalView, setModalView] = useState<ModalView>('list');

  const [addrForm, setAddrForm] = useState({
    city: '',
    street: '',
    house: '',
    apartment: '',
    isDefault: false,
  });
  const [cardForm, setCardForm] = useState({
    cardNumber: '',
    cardHolder: '',
    expiry: '',
    cvc: '',
    isDefault: false,
  });
  const [cardError, setCardError] = useState<string | null>(null);

  useEffect(() => {
    if (modalView !== 'add') return;
    if (activeModal === 'address') {
      setAddrForm({ city: '', street: '', house: '', apartment: '', isDefault: false });
    } else if (activeModal === 'card') {
      setCardForm({ cardNumber: '', cardHolder: '', expiry: '', cvc: '', isDefault: false });
      setCardError(null);
    }
  }, [modalView, activeModal]);

  // Notifications — 3 свитча, сохраняются в AsyncStorage через zustand persist.
  const notifPrefs = useNotificationsStore();

  // Мутации. onSuccess синхронно обновляет auth.store + инвалидирует 'profile'.
  const updateProfileMutation = useMutation({
    mutationFn: (dto: UpdateProfileDto) => updateProfileApi(dto),
    onSuccess: (updatedUser) => {
      useAuthStore.getState().setUser(updatedUser);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      setEditingKey(null);
    },
    onError: (err) => {
      Alert.alert('Ошибка', extractApiError(err, 'Не удалось сохранить изменения.'));
    },
  });

  const uploadFileMutation = useMutation({
    mutationFn: (file: LocalFile) => uploadFileApi(file),
    onSuccess: (resp) => {
      updateProfileMutation.mutate({ avatarUrl: resp.url });
    },
    onError: (err) => {
      Alert.alert('Ошибка', extractApiError(err, 'Не удалось загрузить изображение.'));
    },
  });

  const addAddressMutation = useMutation({
    mutationFn: addAddressApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      setModalView('list');
    },
    onError: (err) =>
      Alert.alert('Ошибка', extractApiError(err, 'Не удалось добавить адрес.')),
  });
  const deleteAddressMutation = useMutation({
    mutationFn: deleteAddressApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
  const setDefaultAddressMutation = useMutation({
    mutationFn: setDefaultAddressApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });

  const addCardMutation = useMutation({
    mutationFn: addCardApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      setModalView('list');
    },
    onError: (err) =>
      Alert.alert('Ошибка', extractApiError(err, 'Не удалось добавить карту.')),
  });
  const deleteCardMutation = useMutation({
    mutationFn: deleteCardApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
  const setDefaultCardMutation = useMutation({
    mutationFn: setDefaultCardApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });

  // ── Handlers ──────────────────────────────────────────────────────────────
  const saveField = (key: keyof UpdateProfileDto, value: string) => {
    const trimmed = value.trim();
    // Не шлём PATCH, если значение не изменилось.
    const current = (user?.[key as keyof typeof user] as string | null | undefined) ?? '';
    if (trimmed === current) {
      setEditingKey(null);
      return;
    }
    updateProfileMutation.mutate({ [key]: trimmed } as UpdateProfileDto);
  };

  const pickAndUploadAvatar = async () => {
    // expo-image-picker: запрашиваем разрешение → открываем галерею → загружаем
    // на POST /files/upload → сохраняем avatarUrl через updateProfileApi.
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Нет доступа к галерее',
        'Разрешите доступ к фотографиям в настройках устройства, чтобы сменить аватар.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    const name = asset.fileName || asset.uri.split('/').pop() || 'avatar.jpg';
    const type = asset.mimeType || 'image/jpeg';
    uploadFileMutation.mutate({ uri: asset.uri, name, type });
  };

  const handleCreateAddress = () => {
    const { city, street, house, apartment, isDefault } = addrForm;
    if (!city.trim() || !street.trim() || !house.trim()) {
      Alert.alert('Не хватает данных', 'Заполните город, улицу и номер дома.');
      return;
    }
    const addressText = [
      street.trim(),
      `д. ${house.trim()}`,
      apartment.trim() ? `кв. ${apartment.trim()}` : null,
    ]
      .filter(Boolean)
      .join(', ');
    addAddressMutation.mutate({
      city: city.trim(),
      addressText,
      isDefault,
    });
  };

  const handleCreateCard = () => {
    setCardError(null);
    const clean = cardForm.cardNumber.replace(/\s/g, '');
    if (clean.length < 16 || !/^\d+$/.test(clean)) {
      setCardError('Введите 16 цифр номера карты.');
      return;
    }
    if (
      !/^[A-Z\s]+$/.test(cardForm.cardHolder) ||
      cardForm.cardHolder.trim().split(/\s+/).length < 2
    ) {
      setCardError('Имя латиницей (напр. IVAN IVANOV).');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(cardForm.expiry)) {
      setCardError('Срок действия в формате MM/YY.');
      return;
    }
    const [mm, yy] = cardForm.expiry.split('/').map(Number);
    if (mm < 1 || mm > 12) {
      setCardError('Некорректный месяц.');
      return;
    }
    const now = new Date();
    const curYY = now.getFullYear() % 100;
    const curMM = now.getMonth() + 1;
    if (yy < curYY || (yy === curYY && mm < curMM)) {
      setCardError('Срок действия карты истёк.');
      return;
    }
    if (!/^\d{3}$/.test(cardForm.cvc)) {
      setCardError('CVC — 3 цифры.');
      return;
    }
    addCardMutation.mutate({
      brand: detectCardBrand(clean),
      last4Digits: clean.slice(-4),
      cardHolder: cardForm.cardHolder.trim(),
      isDefault: cardForm.isDefault,
    });
  };

  const closeModal = () => {
    setActiveModal(null);
    setModalView('list');
  };

  const avatarBusy = uploadFileMutation.isPending || updateProfileMutation.isPending;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <ScrollView
        style={[styles.container, { backgroundColor: palette.bgScreen }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Шапка */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={28} color={palette.textMain} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.textMain }]}>Настройки</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Карточка профиля: аватар + редактируемые поля. */}
        <View
          style={[
            styles.profileCard,
            { backgroundColor: palette.bgCard, borderColor: palette.border },
          ]}
        >
          {/* Аватар: тап по картинке ИЛИ по тексту «Сменить фото» открывает
              системный picker. После выбора изображение заливается на
              POST /files/upload, а затем url пишется в user.avatarUrl через
              PATCH /users/me. */}
          <View style={styles.avatarContainer}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={pickAndUploadAvatar}
              disabled={avatarBusy}
            >
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={[styles.avatarBox, avatarBusy && { opacity: 0.5 }]}
                  contentFit="cover"
                  transition={150}
                />
              ) : (
                <View
                  style={[
                    styles.avatarBox,
                    { backgroundColor: palette.accent },
                    avatarBusy && { opacity: 0.5 },
                  ]}
                >
                  <Text style={styles.avatarText}>{firstLetter}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.changePhotoBtn}
              onPress={pickAndUploadAvatar}
              disabled={avatarBusy}
            >
              {avatarBusy ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text style={[styles.changePhotoText, { color: palette.accent }]}>
                    Загрузка…
                  </Text>
                </View>
              ) : (
                <Text style={[styles.changePhotoText, { color: palette.accent }]}>
                  Сменить фото
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Редактируемые поля профиля — 5 строк.
              EditableRow в режиме редактирования показывает TextInput + кнопку
              галочки; по нажатию фиксирует значение через PATCH /users/me. */}
          <EditableRow
            label="Публичное имя"
            value={publicName}
            onChangeText={setPublicName}
            isEditing={editingKey === 'publicName'}
            onStartEdit={() => setEditingKey('publicName')}
            onSave={() => saveField('publicName', publicName)}
            saving={updateProfileMutation.isPending && editingKey === 'publicName'}
            placeholder="Имя для отображения"
            palette={palette}
          />

        </View>

        {/* Блок меню: Способ оплаты / Адрес доставки / Уведомления / Тема. */}
        <View
          style={[
            styles.menuPanel,
            { backgroundColor: palette.bgCard, borderColor: palette.border },
          ]}
        >
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => {
              setActiveModal('card');
              setModalView('list');
            }}
          >
            <Text style={[styles.menuItemText, { color: palette.textMain }]}>
              Способ оплаты
            </Text>
            <Ionicons name="chevron-forward" size={22} color={palette.textSub} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => {
              setActiveModal('address');
              setModalView('list');
            }}
          >
            <Text style={[styles.menuItemText, { color: palette.textMain }]}>
              Адрес доставки
            </Text>
            <Ionicons name="chevron-forward" size={22} color={palette.textSub} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          {/* Уведомления */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => setActiveModal('notifications')}
          >
            <Text style={[styles.menuItemText, { color: palette.textMain }]}>
              Уведомления
            </Text>
            <Ionicons name="chevron-forward" size={22} color={palette.textSub} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          {/* Тема (идёт ПОСЛЕ уведомлений). */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => setActiveModal('theme')}
          >
            <Text style={[styles.menuItemText, { color: palette.textMain }]}>
              Тема: {themeModeLabel(themeMode)}
            </Text>
            <Ionicons name="chevron-forward" size={22} color={palette.textSub} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Нижняя навигация. palette передаём пропсом, чтобы ActiveTint работал
          в обеих темах. */}
      <View
        style={[
          tabStyles.tabBar,
          { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder },
        ]}
      >
        <TabBarItem
          iconName="home-outline"
          label="Главная"
          palette={palette}
          onPress={() => router.push('/home')}
        />
        <TabBarItem
          iconName="list-outline"
          label="Каталог"
          palette={palette}
          onPress={() => router.push('/catalog')}
        />
        <CartTabItem onPress={() => router.push('/cart')} />
        <TabBarItem
          iconName="heart-outline"
          label="Избранное"
          palette={palette}
          onPress={() => router.push('/favorites')}
        />
        <TabBarItem
          iconName="person"
          label="Профиль"
          palette={palette}
          isActive
          onPress={() => router.push('/profile')}
        />
      </View>

      {/* ── Модалки ───────────────────────────────────────────────────────── */}
      {activeModal === 'card' && (
        <CardModal
          palette={palette}
          onClose={closeModal}
          view={modalView}
          setView={setModalView}
          cards={user?.savedCards ?? []}
          form={cardForm}
          setForm={setCardForm}
          error={cardError}
          onCreate={handleCreateCard}
          onDelete={(id) => deleteCardMutation.mutate(id)}
          onSetDefault={(id) => setDefaultCardMutation.mutate(id)}
          isCreating={addCardMutation.isPending}
          isDeletingId={
            deleteCardMutation.isPending
              ? (deleteCardMutation.variables as number | undefined) ?? null
              : null
          }
        />
      )}
      {activeModal === 'address' && (
        <AddressModal
          palette={palette}
          onClose={closeModal}
          view={modalView}
          setView={setModalView}
          addresses={user?.savedAddresses ?? []}
          form={addrForm}
          setForm={setAddrForm}
          onCreate={handleCreateAddress}
          onDelete={(id) => deleteAddressMutation.mutate(id)}
          onSetDefault={(id) => setDefaultAddressMutation.mutate(id)}
          isCreating={addAddressMutation.isPending}
          isDeletingId={
            deleteAddressMutation.isPending
              ? (deleteAddressMutation.variables as number | undefined) ?? null
              : null
          }
        />
      )}
      {activeModal === 'notifications' && (
        <NotificationsModal
          palette={palette}
          prefs={notifPrefs}
          onClose={closeModal}
        />
      )}
      {activeModal === 'theme' && (
        <ThemeModal
          palette={palette}
          currentMode={themeMode}
          onPick={(mode) => {
            setThemeMode(mode);
            // Даём RN перерисоваться — закрываем на следующем тике.
            setTimeout(closeModal, 120);
          }}
          onClose={closeModal}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Стили: только layout-метрики, цвета приезжают inline через palette.* ────
const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    marginBottom: 8,
  },
  headerTitle: { fontSize: 20, fontWeight: '500' },

  profileCard: {
    borderRadius: 24,
    borderWidth: 2,
    padding: 24,
    marginBottom: 24,
  },
  avatarContainer: { alignItems: 'center', marginBottom: 24 },
  avatarBox: {
    width: 96,
    height: 96,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
  },
  avatarText: { fontSize: 40, color: '#ffffff', fontWeight: '500' },
  changePhotoBtn: { paddingVertical: 4, paddingHorizontal: 16 },
  changePhotoText: { fontSize: 14, fontWeight: '500' },

  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 10,
    minHeight: 66,
  },
  fieldContent: { flex: 1, marginRight: 8 },
  fieldLabel: { fontSize: 12, marginBottom: 2 },
  fieldValue: { fontSize: 16, fontWeight: '500' },
  fieldInput: {
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
    marginTop: 2,
  },
  fieldSaveBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  menuPanel: {
    borderRadius: 24,
    borderWidth: 2,
    overflow: 'hidden',
    marginTop: 24,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  menuItemText: { fontSize: 16, fontWeight: '400' },
  divider: { height: 1 },

  // Модалки.
  modalScrim: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    minHeight: 320,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '600' },
  modalBody: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  listItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  listItemText: { flex: 1 },
  listItemTitle: { fontSize: 15, fontWeight: '500' },
  listItemSub: { fontSize: 12, marginTop: 2 },
  listItemBadge: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  listItemActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 6,
  },
  addBtnText: { fontSize: 14, fontWeight: '600' },
  emptyWrap: { alignItems: 'center', paddingVertical: 32 },
  emptyTitle: { fontSize: 15, fontWeight: '500', marginTop: 12 },
  emptySub: { fontSize: 12, marginTop: 4, textAlign: 'center' },

  // Формы add (card / address).
  formInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  formRow: { flexDirection: 'row', gap: 10 },
  formHelperErr: { fontSize: 12, marginTop: -4, marginBottom: 8 },
  formDefaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 8,
  },
  formDefaultLabel: { fontSize: 14 },
  formSubmit: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  formSubmitText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  modalBackLink: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 14,
  },

  // Notifications modal.
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  notifRowText: { flex: 1, marginRight: 12 },
  notifRowTitle: { fontSize: 15, fontWeight: '500' },
  notifRowSub: { fontSize: 12, marginTop: 2 },

  // Theme modal.
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  themeRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  themeRadioDot: { width: 10, height: 10, borderRadius: 5 },
  themeOptionLabel: { fontSize: 15, fontWeight: '500' },
});

// Отдельные стили для TabBar (используется компонентом TabBarItem снаружи
// главного компонента, так что palette приезжает пропсом).
const tabStyles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    height: 80,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  navLabel: { fontSize: 10, marginTop: 4 },
  navLabelActive: { fontWeight: '600' },
});
