import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { useTranslation } from 'react-i18next';

import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/shared/store/auth.store';
import { usePalette } from '@/shared/store/theme.store';
import { useCartStore } from '@/shared/store/cart.store';
import { addToCartApi } from '@/shared/api/cart.api';
import { checkoutOrder, buyNowOrder, type CheckoutDto } from '@/shared/api/orders.api';
import {
  PICKUP_POINTS,
  KAZAN_REGION,
  type PickupPoint,
} from '@/shared/pickup-points/pickup-points.data';
import type { SavedAddress, SavedCard } from '@/shared/types/auth.types';

// ── Web parity: 4 даты доставки от today+2 и 4 временных слота ──────────────
function buildDeliveryDates(count = 4): { value: string; label: string }[] {
  const DAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const MONTHS = [
    'янв', 'фев', 'мар', 'апр', 'май', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
  ];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + 2 + i);
    const day = d.getDate();
    const month = MONTHS[d.getMonth()];
    const dow = DAYS[d.getDay()];
    const value = d.toISOString().slice(0, 10);
    return { value, label: `${day} ${month}, ${dow}` };
  });
}

const TIME_SLOTS = [
  '09:00 — 12:00',
  '12:00 — 15:00',
  '15:00 — 18:00',
  '18:00 — 21:00',
];

type PaymentMethodUI = 'card_online' | 'saved_card' | 'cash_on_delivery';

// Парсер строки адреса из `savedAddresses[i].addressText` — 1:1 с
// web `Checkout.tsx::parseAddressText`. Выдёргивает `д. X` и `кв. Y`.
function parseAddressText(text: string) {
  let street = text;
  let building = '';
  let apartment = '';

  const houseMatch = text.match(/,\s*д\.\s*([^,]+)/);
  if (houseMatch) building = houseMatch[1].trim();

  const aptMatch = text.match(/,\s*кв\.\s*([^,]+)/);
  if (aptMatch) apartment = aptMatch[1].trim();

  if (houseMatch && typeof houseMatch.index === 'number') {
    street = text.substring(0, houseMatch.index).trim();
  } else if (aptMatch && typeof aptMatch.index === 'number') {
    street = text.substring(0, aptMatch.index).trim();
  }

  return { street, building, apartment };
}

const COLORS = {
  bgMain: '#f8f8fa',
  bgCard: '#ffffff',
  primary: '#0d1bc2',
  textMain: '#000000',
  textSub: '#888888',
  textOldPrice: '#a0a0a0',
  border: '#222222',
  borderLight: '#d0d0d0',
  purple: '#6b21a8',
  green: '#22c55e',
  yellow: '#eab308',
};

// Вспомогательный компонент для полей ввода
const InputField = ({ label, value, onChangeText, placeholder, showCheck, multiline = false, height = 56 }: any) => {
  return (
    <View style={[styles.inputContainer, { height: multiline ? 100 : height }]}>
      {value ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TextInput
        style={[styles.input, { paddingTop: value && !multiline ? 16 : 0 }, multiline && { textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={value ? '' : placeholder || label}
        placeholderTextColor={COLORS.textSub}
        multiline={multiline}
      />
      {showCheck && value.length > 0 && (
        <View style={styles.checkIcon}>
          <Ionicons name="checkmark-circle" size={24} color={COLORS.green} />
        </View>
      )}
    </View>
  );
};

// Вариант оплаты — радио-карточка 1:1 с web PaymentOption.
const PayOption = ({
  active,
  icon,
  title,
  subtitle,
  onPress,
}: {
  active: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.85}
    style={[styles.payOption, active && styles.payOptionActive]}
  >
    <View style={[styles.radioDotOuter, active && styles.radioDotOuterActive]}>
      {active ? <View style={styles.radioDotInner} /> : null}
    </View>
    <View
      style={[
        styles.payIconWrap,
        active && { backgroundColor: 'rgba(117,13,197,0.08)' },
      ]}
    >
      <Ionicons
        name={icon}
        size={18}
        color={active ? COLORS.purple : COLORS.textSub}
      />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={[styles.payTitle, active && { color: COLORS.purple }]}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.paySubtitle}>{subtitle}</Text> : null}
    </View>
  </TouchableOpacity>
);

export default function CheckoutScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { items: localItems, clearCart: clearLocalCart } = useCartStore();
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));

  const params = useLocalSearchParams<{ type?: string; productId?: string; totalPrice?: string; totalOldPrice?: string }>();
  const type = params.type as string;
  const productId = params.productId ? Number(params.productId) : null;
  const isOneClick = type === 'one-click' && !!productId;

  const [deliveryMethod, setDeliveryMethod] = useState<'courier' | 'pickup'>('courier');
  const [isModalVisible, setModalVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodUI>('card_online');

  // Даты / время / выбранный ПВЗ / выбранная карта — паритет с web checkout.
  const deliveryDates = React.useMemo(() => buildDeliveryDates(4), []);
  const [deliveryDate, setDeliveryDate] = useState<string>(deliveryDates[0].value);
  const [deliveryTime, setDeliveryTime] = useState<string>(TIME_SLOTS[0]);
  const [selectedPickupPoint, setSelectedPickupPoint] = useState<PickupPoint | null>(
    PICKUP_POINTS[0] ?? null,
  );
  const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  // Форма контактных данных. Дефолты — пустые строки; реальные значения
  // приезжают из `useAuth()` в useEffect ниже. Раньше здесь стояли
  // захардкоженные 'Дмитрий' / '+7-812-509-65-00' и фейковый адрес
  // Санкт-Петербурга — это обманывало пользователя и ломало заказ.
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Форма адреса доставки
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [house, setHouse] = useState('');
  const [apartment, setApartment] = useState('');
  const [comment, setComment] = useState('');
  const [courierPoint, setCourierPoint] = useState({
    latitude: KAZAN_REGION.latitude,
    longitude: KAZAN_REGION.longitude,
  });

  // ── Гидратация формы из профиля ────────────────────────────────────────────
  // 1:1 с web `Checkout.tsx`: displayName = publicName || firstName+lastName ||
  // name, телефон + email из user, а город/улица/дом/квартира — из дефолтного
  // savedAddress, пропущенного через parseAddressText.

  useEffect(() => {
    if (!user) return;
    const displayName =
      user.publicName ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      user.name ||
      '';
    setName((prev) => prev || displayName);
    if (user.phone) setPhone((prev) => prev || user.phone!);
    if (user.email) setEmail((prev) => prev || user.email);

    const defaultAddr = user.savedAddresses?.find((a) => a.isDefault);
    if (defaultAddr) {
      const parsed = parseAddressText(defaultAddr.addressText || '');
      setCity((prev) => prev || defaultAddr.city);
      setStreet((prev) => prev || parsed.street);
      setHouse((prev) => prev || parsed.building);
      setApartment((prev) => prev || parsed.apartment);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Итого из корзины (передаётся через параметры маршрута)
  const totalPrice = Number(params.totalPrice) || 0;
  const totalOldPrice = Number(params.totalOldPrice) || totalPrice;

  // ─── Реальный чекаут ────────────────────────────────────────────────────────

  const [showSuccess, setShowSuccess] = useState(false);

  // Бэкенд оформляет заказ из server-side корзины (Order { status: 'cart' }).
  // Мобильная корзина — локальный Zustand, поэтому перед checkout мы пушим
  // все позиции через POST /cart/add (idempotent на бэке: addToCart upsert'ит
  // по productId), а после успешного оформления — чистим локальный стор.
  const checkoutMutation = useMutation({
    mutationFn: async (dto: CheckoutDto) => {
      if (!isAuthenticated) {
        throw new Error('UNAUTHENTICATED');
      }
      // 1. Синхронизируем все локальные позиции на сервер
      if (localItems.length > 0) {
        await Promise.all(
          localItems.map((item) =>
            addToCartApi({
              productId: item.productId,
              quantity: item.quantity,
            }),
          ),
        );
      }

      // 2. Оформляем заказ
      if (isOneClick) {
        return await buyNowOrder({
          productId: productId!,
          quantity: 1,
          deliveryType: dto.deliveryType as 'courier' | 'pickup',
          deliveryAddress: dto.deliveryAddress,
          paymentMethod: dto.paymentMethod,
          deliveryDateFrom: dto.deliveryDateFrom,
          deliveryDateTo: dto.deliveryDateTo,
          deliveryTimeSlot: dto.deliveryTimeSlot,
        });
      }

      return await checkoutOrder(dto);
    },
    onSuccess: async () => {
      clearLocalCart();
      await queryClient.invalidateQueries({ queryKey: ['cart'] });
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      setShowSuccess(true);
    },
    onError: (error: unknown) => {
      console.error('[checkout] checkout error:', error);

      if (error instanceof Error && error.message === 'UNAUTHENTICATED') {
        Alert.alert(
          'Войдите в аккаунт',
          'Чтобы оформить заказ, необходимо войти или зарегистрироваться.',
          [
            { text: 'Отмена', style: 'cancel' },
            { text: 'Войти', onPress: () => router.push('/login') },
          ],
        );
        return;
      }

      // Сообщение бэкенда (например, «Товар X закончился, доступно 2 шт.»)
      let message = 'Не удалось оформить заказ. Попробуйте ещё раз.';
      if (isAxiosError(error)) {
        console.error('[checkout] backend response:', error.response?.status, error.response?.data);
        const data = error.response?.data as
          | { message?: string | string[] }
          | undefined;
        if (Array.isArray(data?.message)) {
          message = data.message.join('\n');
        } else if (typeof data?.message === 'string') {
          message = data.message;
        }
      }
      Alert.alert('Ошибка оформления заказа', message);
    },
  });

  // Маппинг UI-выбора оплаты на enum бэкенда. 1:1 с web Checkout.
  const mapPaymentMethod = (m: PaymentMethodUI): string => {
    if (m === 'cash_on_delivery') return 'cash';
    return 'card';
  };

  // Синхронизация выбранной карты с профилем (дефолтная или первая).
  useEffect(() => {
    if (user?.savedCards && user.savedCards.length > 0 && !selectedCard) {
      const def = user.savedCards.find((c) => c.isDefault) ?? user.savedCards[0];
      setSelectedCard(def);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.savedCards?.length]);

  const handlePay = () => {
    if (!isOneClick && localItems.length === 0) {
      Alert.alert('Корзина пуста', 'Добавьте товары перед оформлением.');
      return;
    }
    if (!name.trim() || !phone.trim()) {
      Alert.alert(
        'Не хватает данных',
        'Заполните имя и телефон в контактных данных.',
      );
      return;
    }

    let deliveryAddress = '';
    if (deliveryMethod === 'pickup') {
      if (!selectedPickupPoint) {
        Alert.alert('Выберите ПВЗ', 'Пожалуйста, выберите пункт выдачи заказа.');
        return;
      }
      deliveryAddress = selectedPickupPoint.addressText;
    } else {
      deliveryAddress = [
        city,
        street,
        house && `д. ${house}`,
        apartment && `кв. ${apartment}`,
      ]
        .filter(Boolean)
        .join(', ');
      if (!deliveryAddress.trim()) {
        Alert.alert(
          'Не хватает данных',
          'Укажите адрес доставки (город, улица, дом).',
        );
        return;
      }
    }

    const deliveryDateIso = deliveryDate
      ? new Date(deliveryDate).toISOString()
      : undefined;

    const dto: CheckoutDto = {
      deliveryAddress,
      deliveryType: deliveryMethod === 'pickup' ? 'pickup' : 'courier',
      paymentMethod: mapPaymentMethod(paymentMethod),
      ...(comment.trim() ? { comment: comment.trim() } : {}),
      ...(deliveryDateIso ? { deliveryDateFrom: deliveryDateIso, deliveryDateTo: deliveryDateIso } : {}),
      ...(deliveryTime ? { deliveryTimeSlot: deliveryTime } : {}),
    };

    checkoutMutation.mutate(dto);
  };

  const handleSuccessClose = () => {
    setShowSuccess(false);
    router.replace('/order-history');
  };

  const renderPickup = () => (
    <View style={styles.deliveryDetailsBox}>
      <Text style={styles.deliveryDetailsLabel}>
        Выберите пункт выдачи на карте:
      </Text>
      <View style={{ height: 240, borderRadius: 8, overflow: 'hidden', marginBottom: 12, borderWidth: 1, borderColor: COLORS.borderLight }}>
        <MapView
          style={{ flex: 1 }}
          initialRegion={KAZAN_REGION}
        >
          {PICKUP_POINTS.map((p) => (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              title={p.name}
              description={p.addressText}
              pinColor={selectedPickupPoint?.id === p.id ? '#750DC5' : '#cf3030'}
              onPress={() => setSelectedPickupPoint(p)}
            />
          ))}
        </MapView>
      </View>
      {selectedPickupPoint ? (
        <View style={[styles.pvzItem, styles.pvzItemActive]}>
          <View style={[styles.radioDotOuter, styles.radioDotOuterActive]}>
            <View style={styles.radioDotInner} />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.pvzName, { color: COLORS.purple }]}>
              {selectedPickupPoint.name}
            </Text>
            <Text style={styles.pvzAddr}>{selectedPickupPoint.addressText}</Text>
            <Text style={styles.pvzHours}>⏰ {selectedPickupPoint.hours}</Text>
          </View>
        </View>
      ) : (
        <View style={[styles.pvzItem, { justifyContent: 'center' }]}>
          <Text style={styles.pvzAddr}>
            Выберите пункт выдачи на карте, нажав на маркер.
          </Text>
        </View>
      )}
    </View>
  );

  // ── Хелпер: заполнить форму данными выбранного сохранённого адреса.
  //    После выбора любой другой — все поля перезатираются, чтобы пользователь
  //    не смешал части разных адреSb так же
  const applySavedAddress = (addr: NonNullable<typeof user>['savedAddresses'] extends (infer T)[] | undefined ? T : never) => {
    const parsed = parseAddressText(addr.addressText || '');
    setCity(addr.city);
    setStreet(parsed.street);
    setHouse(parsed.building);
    setApartment(parsed.apartment);
    setSelectedAddressId(addr.id);
  };

  const savedAddresses = user?.savedAddresses ?? [];
  const savedCards = user?.savedCards ?? [];

  const renderCourier = () => (
    <>
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('checkout.deliveryAddress')}</Text>
      </View>

      {/* Список сохранённых адресов — parity с web Checkout.tsx. Клик
          подставляет данные в форму и выделяет карточку фиолетовым кольцом. */}
      {isAuthenticated && savedAddresses.length > 0 && (
        <View style={[styles.formGroup, { gap: 8 }]}>
          <Text style={[styles.subLabel, { color: palette.textSub }]}>
            {t('checkout.savedAddresses')}
          </Text>
          {savedAddresses.map((addr) => {
            const active = selectedAddressId === addr.id;
            return (
              <TouchableOpacity
                key={addr.id}
                onPress={() => applySavedAddress(addr)}
                activeOpacity={0.85}
                style={[
                  styles.savedItemCard,
                  {
                    backgroundColor: palette.bgCard,
                    borderColor: active ? COLORS.purple : palette.border,
                  },
                ]}
              >
                <View style={styles.savedItemRadio}>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={active ? COLORS.purple : palette.textSub}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.savedItemTitle, { color: palette.textMain }]}
                    numberOfLines={1}
                  >
                    {addr.city}, {addr.addressText}
                  </Text>
                  {addr.isDefault && (
                    <Text style={[styles.savedItemHint, { color: COLORS.purple }]}>
                      {t('checkout.defaultBadge')}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View style={styles.formGroup}>
        <View style={{ height: 180, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.borderLight }}>
          <MapView
            style={{ flex: 1 }}
            initialRegion={KAZAN_REGION}
            onPress={async (e) => {
              const { latitude, longitude } = e.nativeEvent.coordinate;
              setCourierPoint({ latitude, longitude });
              try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== 'granted') {
                  Alert.alert(
                    'Нет доступа к геолокации',
                    'Разрешите доступ к геолокации, чтобы автоматически определять адрес доставки.',
                  );
                  return;
                }
                const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
                if (geo && geo.length > 0) {
                  const place = geo[0];
                  if (place.city || place.subregion || place.region) {
                    setCity(place.city || place.subregion || place.region || '');
                  }
                  if (place.street) setStreet(place.street);
                  if (place.streetNumber || place.name) {
                    setHouse(place.streetNumber || place.name || '');
                  }
                }
              } catch (err) {
                console.error(err);
              }
            }}
          >
            <Marker coordinate={courierPoint} title="Точка доставки" />
          </MapView>
        </View>
        <InputField label="Город" placeholder="Город *" value={city} onChangeText={setCity} showCheck />
        <InputField label="Улица" placeholder="Улица *" value={street} onChangeText={setStreet} showCheck />
        <View style={styles.rowInputs}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <InputField label="Дом" placeholder="Улица" value={house} onChangeText={setHouse} showCheck />
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <InputField label="Квартира" placeholder="Квартира" value={apartment} onChangeText={setApartment} showCheck />
          </View>
        </View>
      </View>

      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('checkout.deliveryDetails')}</Text>
      </View>
      <View style={styles.formGroup}>
        <Text style={styles.subLabel}>Дата доставки</Text>
        <View style={styles.gridRow}>
          {deliveryDates.map((d) => {
            const active = deliveryDate === d.value;
            return (
              <TouchableOpacity
                key={d.value}
                onPress={() => setDeliveryDate(d.value)}
                style={[styles.pillBox, active && styles.pillBoxActive]}
                activeOpacity={0.85}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.subLabel, { marginTop: 16 }]}>Время доставки</Text>
        <View style={styles.gridRow}>
          {TIME_SLOTS.map((slot) => {
            const active = deliveryTime === slot;
            return (
              <TouchableOpacity
                key={slot}
                onPress={() => setDeliveryTime(slot)}
                style={[styles.pillBox, active && styles.pillBoxActive]}
                activeOpacity={0.85}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {slot}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.subLabel, { marginTop: 16 }]}>Пожелания к доставке</Text>
        <InputField
          label="Сообщение"
          placeholder="Сообщение"
          value={comment}
          onChangeText={setComment}
          multiline
        />
      </View>
    </>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        
        {/* Header */}
        <View style={[styles.header, { backgroundColor: palette.bgScreen }]}>
          <Text style={[styles.breadcrumbs, { color: palette.textSub }]}>
            {t('checkout.breadcrumbHome')} / {t('checkout.breadcrumbCart')} / {t('checkout.breadcrumbCheckout')}
          </Text>
          <View style={styles.titleRow}>
            <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8 }}>
              <Ionicons name="chevron-back" size={28} color={palette.textMain} />
            </TouchableOpacity>
            <Text style={[styles.title, { color: palette.textMain }]}>
              {t('checkout.title')}
            </Text>
          </View>
        </View>

        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          
          {/* Способ доставки (кнопка) */}
          <TouchableOpacity 
            style={styles.deliveryMethodSelector} 
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.deliveryMethodText}>
              {deliveryMethod === 'pickup' ? 'Самовывоз' : 'Курьер'}
            </Text>
            <Ionicons name="chevron-forward" size={24} color={COLORS.textMain} />
          </TouchableOpacity>

          {/* Детали способу доставки */}
          {deliveryMethod === 'pickup' ? renderPickup() : renderCourier()}

          {/* Контактные данные */}
          <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('checkout.contactDetails')}</Text>
            <TouchableOpacity>
              <Ionicons name="create-outline" size={24} color={COLORS.textMain} />
            </TouchableOpacity>
          </View>
          <View style={styles.formGroup}>
            <InputField label="Имя" placeholder="Имя *" value={name} onChangeText={setName} showCheck />
            <InputField label="Телефон" placeholder="Телефон *" value={phone} onChangeText={setPhone} showCheck />
            <InputField label="Email" placeholder="Email" value={email} onChangeText={setEmail} showCheck />
          </View>

          {/* Оплата */}
          <View style={styles.sectionHeaderRowCenter}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('checkout.payment')}</Text>
          </View>
          
          <View style={styles.payMethodsList}>
            {/* Онлайн оплата картой / СБП */}
            <PayOption
              active={paymentMethod === 'card_online'}
              icon="qr-code-outline"
              title="Оплата картой онлайн"
              subtitle="СБП, Tinkoff Pay или банковская карта"
              onPress={() => setPaymentMethod('card_online')}
            />

            {/* Сохранённая карта */}
            {isAuthenticated && (
              <>
                <PayOption
                  active={paymentMethod === 'saved_card'}
                  icon="card-outline"
                  title={
                    selectedCard
                      ? `${selectedCard.brand} •••• ${selectedCard.last4Digits}`
                      : 'Сохранённая карта'
                  }
                  subtitle={
                    selectedCard
                      ? selectedCard.cardHolder ?? 'Сохранённая карта'
                      : savedCards.length > 0
                        ? t('checkout.selectSavedCard')
                        : t('checkout.noSavedCards')
                  }
                  onPress={() => setPaymentMethod('saved_card')}
                />

                {/* Список сохранённых карт — виден только когда выбран
                    режим «Сохранённая карта». Клик выделяет карту,
                    и её данные уходят в checkout как paymentMethod=card. */}
                {paymentMethod === 'saved_card' && savedCards.length > 0 && (
                  <View style={{ gap: 8, paddingLeft: 8 }}>
                    {savedCards.map((card) => {
                      const active = selectedCard?.id === card.id;
                      return (
                        <TouchableOpacity
                          key={card.id}
                          onPress={() => setSelectedCard(card)}
                          activeOpacity={0.85}
                          style={[
                            styles.savedItemCard,
                            {
                              backgroundColor: palette.bgCard,
                              borderColor: active ? COLORS.purple : palette.border,
                            },
                          ]}
                        >
                          <View style={styles.savedItemRadio}>
                            <Ionicons
                              name={active ? 'radio-button-on' : 'radio-button-off'}
                              size={20}
                              color={active ? COLORS.purple : palette.textSub}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.savedItemTitle, { color: palette.textMain }]}
                              numberOfLines={1}
                            >
                              {card.brand} •••• {card.last4Digits}
                            </Text>
                            {card.cardHolder ? (
                              <Text
                                style={[styles.savedItemHint, { color: palette.textSub }]}
                                numberOfLines={1}
                              >
                                {card.cardHolder}
                              </Text>
                            ) : null}
                            {card.isDefault && (
                              <Text style={[styles.savedItemHint, { color: COLORS.purple }]}>
                                {t('checkout.defaultCardBadge')}
                              </Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </>
            )}

            {/* Оплата при получении */}
            <PayOption
              active={paymentMethod === 'cash_on_delivery'}
              icon="wallet-outline"
              title="Оплата при получении"
              subtitle="Наличными или картой курьеру"
              onPress={() => setPaymentMethod('cash_on_delivery')}
            />
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerTotalLabel}>Итого:</Text>
          <View style={styles.footerPrices}>
            <Text style={styles.footerTotalPrice}>{totalPrice.toLocaleString('ru-RU')} ₽</Text>
            <Text style={styles.footerOldPrice}>{totalOldPrice.toLocaleString('ru-RU')} ₽</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.payButton,
              checkoutMutation.isPending && styles.payButtonDisabled,
            ]}
            onPress={handlePay}
            disabled={checkoutMutation.isPending}
          >
            {checkoutMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.payButtonText}>Оплатить</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Модалка выбора способа доставки */}
        <Modal
          visible={isModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Способы доставки</Text>
              
              <View style={styles.modalOptionsRow}>
                <TouchableOpacity 
                  style={[styles.radioBox, deliveryMethod === 'pickup' && styles.radioBoxActive]}
                  onPress={() => setDeliveryMethod('pickup')}
                >
                  <Text style={styles.radioBoxText}>Самовывоз</Text>
                  <View style={[styles.radioDotOuter, deliveryMethod === 'pickup' && styles.radioDotOuterActive]}>
                    {deliveryMethod === 'pickup' && <View style={styles.radioDotInner} />}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.radioBox, deliveryMethod === 'courier' && styles.radioBoxActive]}
                  onPress={() => setDeliveryMethod('courier')}
                >
                  <Text style={styles.radioBoxText}>Курьер</Text>
                  <View style={[styles.radioDotOuter, deliveryMethod === 'courier' && styles.radioDotOuterActive]}>
                    {deliveryMethod === 'courier' && <View style={styles.radioDotInner} />}
                  </View>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.modalSelectBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalSelectBtnText}>Выбрать</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Модалка успешного оформления заказа */}
        <Modal
          visible={showSuccess}
          transparent
          animationType="fade"
          onRequestClose={handleSuccessClose}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, styles.successModal]}>
              <View style={styles.successIconWrap}>
                <Ionicons name="checkmark-circle" size={72} color={COLORS.green} />
              </View>
              <Text style={styles.successTitle}>Заказ оформлен!</Text>
              <Text style={styles.successText}>
                Мы получили ваш заказ. Отслеживайте статус в разделе
                «Покупки».
              </Text>
              <TouchableOpacity
                style={styles.modalSelectBtn}
                onPress={handleSuccessClose}
              >
                <Text style={styles.modalSelectBtnText}>
                  Перейти к покупкам
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgMain,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: COLORS.bgMain,
  },
  breadcrumbs: {
    fontSize: 12,
    color: COLORS.textSub,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '500',
    color: COLORS.textMain,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  deliveryMethodSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.purple,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#faf5ff', // very light purple tint
    marginBottom: -1, // overlap border
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    zIndex: 2,
  },
  deliveryMethodText: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textMain,
  },
  deliveryDetailsBox: {
    borderWidth: 1,
    borderColor: COLORS.purple,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    padding: 16,
    backgroundColor: '#faf5ff',
    marginBottom: 24,
  },
  deliveryDetailsLabel: {
    fontSize: 12,
    color: COLORS.textMain,
    marginBottom: 8,
  },
  deliveryDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  deliveryDetailsText: {
    fontSize: 14,
    color: COLORS.textSub,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionHeaderRowCenter: {
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textMain,
    marginRight: 8,
  },
  formGroup: {
    gap: 12,
  },
  inputContainer: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: COLORS.bgCard,
    position: 'relative',
  },
  inputLabel: {
    position: 'absolute',
    top: 6,
    left: 12,
    fontSize: 10,
    color: COLORS.textSub,
  },
  input: {
    fontSize: 16,
    color: COLORS.textMain,
    padding: 0,
  },
  checkIcon: {
    position: 'absolute',
    right: 12,
    top: 14,
  },
  rowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  subLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMain,
    marginBottom: -4,
  },
  dateBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginRight: 8,
  },
  dateBoxInactive: {
    borderColor: COLORS.borderLight,
    marginRight: 0,
    marginLeft: 8,
  },
  dateText: {
    fontSize: 14,
    color: COLORS.textMain,
  },
  dateTextInactive: {
    fontSize: 14,
    color: COLORS.textSub,
  },
  timeBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timeText: {
    fontSize: 14,
    color: COLORS.textMain,
  },
  onlinePaymentNotice: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.green,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 20,
    backgroundColor: '#f0fdf4',
  },
  onlinePaymentText: {
    fontSize: 14,
    color: COLORS.textMain,
  },
  paymentMethodsScroll: {
    gap: 12,
    paddingBottom: 20,
  },
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    backgroundColor: COLORS.yellow,
    width: 110,
    height: 60,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  paymentCardActive: {
    // any active styles
  },
  paymentCardText: {
    fontSize: 12,
    color: COLORS.textMain,
    fontWeight: '500',
  },
  paymentCardSbp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 110,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bgCard,
    gap: 6,
  },
  sbpLogoMock: {
    width: 24,
    height: 24,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sbpTriangle: {
    position: 'absolute',
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    top: 4,
  },
  sbpText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1e3a8a',
  },
  paymentCardNew: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 140,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 12,
  },
  paymentCardNewText: {
    fontSize: 14,
    color: COLORS.textMain,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    backgroundColor: COLORS.bgMain,
  },
  footerTotalLabel: {
    fontSize: 16,
    color: COLORS.textMain,
    marginBottom: 4,
  },
  footerPrices: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 20,
  },
  footerTotalPrice: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textMain,
  },
  footerOldPrice: {
    fontSize: 14,
    color: COLORS.textOldPrice,
    textDecorationLine: 'line-through',
  },
  payButton: {
    backgroundColor: COLORS.primary,
    width: '100%',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  payButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  payButtonDisabled: {
    opacity: 0.7,
  },

  // Success modal
  successModal: {
    paddingVertical: 32,
  },
  successIconWrap: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textMain,
    marginBottom: 12,
  },
  successText: {
    fontSize: 14,
    color: COLORS.textSub,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
    lineHeight: 20,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textMain,
    marginBottom: 24,
  },
  modalOptionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 32,
    gap: 12,
  },
  radioBox: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  radioBoxActive: {
    borderColor: COLORS.border,
  },
  radioBoxText: {
    fontSize: 14,
    color: COLORS.textMain,
  },
  radioDotOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#e5e5e5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioDotOuterActive: {
    backgroundColor: '#fff',
  },
  radioDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.purple,
  },
  modalSelectBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 8,
  },
  modalSelectBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },

  // ── Web-parity: ПВЗ, даты, слоты, оплата ────────────────────────────────
  pvzItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.bgCard,
    marginBottom: 8,
  },
  pvzItemActive: {
    borderColor: COLORS.purple,
    backgroundColor: '#faf5ff',
  },
  pvzName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMain,
  },
  pvzAddr: {
    fontSize: 12,
    color: COLORS.textSub,
    marginTop: 2,
    lineHeight: 16,
  },
  pvzHours: {
    fontSize: 11,
    color: COLORS.textSub,
    marginTop: 4,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  pillBox: {
    flexBasis: '48%',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
  },
  pillBoxActive: {
    borderColor: COLORS.purple,
    backgroundColor: '#faf5ff',
  },
  pillText: {
    fontSize: 13,
    color: COLORS.textMain,
    fontWeight: '500',
  },
  pillTextActive: {
    color: COLORS.purple,
  },
  payMethodsList: {
    gap: 10,
    paddingBottom: 8,
  },
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.bgCard,
  },
  payOptionActive: {
    borderColor: COLORS.purple,
    backgroundColor: '#faf5ff',
  },
  payIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
    marginLeft: 12,
    marginRight: 12,
  },
  payTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMain,
  },
  paySubtitle: {
    fontSize: 11,
    color: COLORS.textSub,
    marginTop: 2,
  },

  // ── Карточка сохранённого адреса/карты (radio-style) ───────────────────────
  savedItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 10,
  },
  savedItemRadio: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedItemTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  savedItemHint: {
    fontSize: 11,
    marginTop: 2,
  },
});
