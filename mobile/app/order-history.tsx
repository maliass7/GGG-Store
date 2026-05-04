// ─── Покупки (mobile, parity с web Purchases.tsx) ────────────────────────────
//
// Структурно повторяет веб-страницу `/purchases`:
//   1) ПЛОСКИЙ список — каждый OrderItem рендерится отдельной карточкой
//      (а не группировкой по заказу). Это та же модель, что и на сайте:
//      `flattenOrdersToPurchases(orders)`.
//   2) Карточка содержит ТРИ блока (на мобилке — сверху вниз):
//        a) фото 150×150 на фоне #F6F6F6 + бейдж статуса (rounded-md, цветная
//           заливка bg-*-100 / text-*-800, как `BADGE_CLASSES` в web).
//        b) имя товара (line-clamp-2, hover ggg-blue), статус наличия +
//           кнопка-сердечко (ggg-purple/10 active).
//        c) рейтинг звёзды (только для delivered) + цена + oldPrice +
//           главная кнопка ("Код получения" / "В корзину" / "В корзине" /
//           "Нет в наличии").
//   3) Спец. блок «Код получения»: для статуса ready_for_pickup — зелёная
//      кнопка-аутлайн, ровно как на сайте.
//
// Сортировка — та же priority-функция, что и в web Purchases.tsx:
//   ready_for_pickup (0) > active (1) > delivered (2) > cancelled (3),
//   внутри группы — по дате (новее выше).
//
// Отзывы: модалка POST /products/:id/reviews. После успеха или 409 кнопка
// «Оставить отзыв» скрывается для productId в рамках текущей сессии.

import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import * as ImagePicker from "expo-image-picker";

import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import ProductImagePlaceholder from "@/components/ProductImagePlaceholder";
import { usePalette } from "@/shared/store/theme.store";
import {
  getMyOrders,
  type Order,
  type OrderItem as ApiOrderItem,
} from "@/shared/api/orders.api";
import { createReview, updateReview, deleteReview, getProductReviews, type CreateReviewDto } from "@/shared/api/reviews.api";
import { uploadFileApi } from "@/shared/api/files.api";
import { useAuth } from "@/hooks/useAuth";
import { useCartStore } from "@/shared/store/cart.store";
import { useFavoritesStore } from "@/shared/store/favorites.store";
import { BRAND, getOrderStatusBadge } from "@/shared/theme/colors";

// ─── Палитра ─────────────────────────────────────────────────────────────────
// Bg/fg бейджей — берём из `getOrderStatusBadge` (в `shared/theme/colors.ts`).
// Никаких локальных hex для статусов не задаём, чтобы оставаться 1:1 с сайтом.
const COLORS = {
  bgMain: BRAND.bgScreen,
  bgCard: BRAND.white,
  primary: BRAND.blue, // ggg-blue #091D9E
  purple: BRAND.purple, // ggg-purple
  textMain: BRAND.gray600,
  textSub: BRAND.gray400,
  textMuted: BRAND.gray300,
  textOldPrice: BRAND.gray300,
  stockGreen: "#22C55E", // text-green-500
  borderLight: BRAND.gray100,
  navInactive: BRAND.gray300,
  navActive: BRAND.blue,
  starFilled: BRAND.purple,
  starEmpty: "#D1D5DB",
  errorRed: "#DC2626",
  // Цвета "Кода получения" (зелёный аутлайн как на сайте — border-green-600 /
  // text-green-700).
  pickupBorder: "#16A34A",
  pickupText: "#15803D",
  // "Нет в наличии" disabled-фон / "В корзине" success.
  outOfStockBg: "#E5E5E5",
  outOfStockText: "#838383",
  inCartBg: "#DCFCE7", // green-100
  inCartText: "#15803D", // green-700
  inCartBorder: "#BBF7D0", // green-200
  productBg: "#F6F6F6", // bg-[#F6F6F6] под фото на сайте
};

// ─── i18n-ключи статусов как на вебе → русские подписи ────────────────────────
// (web использует i18n; здесь явно мапим, чтобы текст совпадал с переводом ru.json)
function statusLabel(status: string): string {
  switch (status) {
    case "new":
      return "Новый";
    case "processing":
      return "В обработке";
    case "shipped":
      return "Отправлен";
    case "ready_for_pickup":
      return "Готов к выдаче";
    case "delivered":
      return "Получен";
    case "cancelled":
      return "Отменён";
    default:
      return status;
  }
}

// ─── Утилиты для чисел (Prisma Decimal → число) ──────────────────────────────
function num(v: unknown): number {
  if (v === null || v === undefined) return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

// ─── Плоская модель «покупка» (1 OrderItem = 1 Purchase) — повтор web ────────
interface Purchase {
  id: string; // `${orderId}-${itemId}`
  orderId: number;
  orderStatus: string;
  pickupCode: string | null;
  deliveryType: string | null;
  deliveryAddress: string | null;
  date: string;
  item: ApiOrderItem;
}

function flattenOrdersToPurchases(orders: Order[]): Purchase[] {
  return orders.flatMap((order) =>
    order.items.map<Purchase>((item) => ({
      id: `${order.id}-${item.id}`,
      orderId: order.id,
      orderStatus: order.status,
      pickupCode: order.pickupCode ?? null,
      deliveryType: order.deliveryType ?? null,
      deliveryAddress: order.deliveryAddress ?? null,
      date: order.createdAt,
      item,
    })),
  );
}

/** Перевод кода способа доставки в человекочитаемую подпись. 1:1 с web. */
function deliveryTypeLabel(type: string | null | undefined): string {
  switch (type) {
    case "pickup":
      return "Пункт выдачи";
    case "courier":
      return "Курьер";
    case "post":
      return "Почта";
    default:
      return "—";
  }
}

function priorityForSort(status: string): number {
  if (status === "cancelled") return 3;
  if (status === "delivered") return 2;
  if (status === "ready_for_pickup") return 0;
  return 1;
}

// ─── Звёзды для рейтинга / интерактивные ──────────────────────────────────────
const StarRating = ({
  rating,
  onRate,
  size = 22,
}: {
  rating: number;
  onRate?: (r: number) => void;
  size?: number;
}) => (
  <View style={{ flexDirection: "row", gap: 4 }}>
    {[1, 2, 3, 4, 5].map((star) => (
      <TouchableOpacity
        key={star}
        onPress={() => onRate && onRate(star)}
        disabled={!onRate}
        activeOpacity={0.7}
        hitSlop={4}
      >
        <Ionicons
          name={star <= rating ? "star" : "star-outline"}
          size={size}
          color={star <= rating ? COLORS.starFilled : COLORS.starEmpty}
        />
      </TouchableOpacity>
    ))}
  </View>
);

// ─── Карточка одной покупки ───────────────────────────────────────────────────
const PurchaseCard = ({
  purchase,
  onReviewPress,
  onShowPickupCode,
  reviewedProductIds,
}: {
  purchase: Purchase;
  onReviewPress: (item: ApiOrderItem) => void;
  onShowPickupCode: (purchase: Purchase) => void;
  reviewedProductIds: Set<number>;
}) => {
  const router = useRouter();
  const palette = usePalette();
  const product = purchase.item.product;
  const productId = purchase.item.productId;

  const badge = getOrderStatusBadge(purchase.orderStatus);
  const price = num(product?.price);
  const oldPrice = num(product?.oldPrice);
  const stock = num(product?.stockQuantity);
  const imageUri = product?.imageUrl?.trim() || undefined;

  const isInCart = useCartStore((s) =>
    s.items.some((i) => i.productId === productId),
  );
  const isFav = useFavoritesStore((s) =>
    s.items.some((i) => i.id === productId),
  );
  const addCartItem = useCartStore((s) => s.addItem);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  // Бейдж скидки в правом верхнем углу фото — как на сайте.
  const discountPct = useMemo(() => {
    if (!oldPrice || oldPrice <= price) return 0;
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  }, [oldPrice, price]);

  const isDelivered = purchase.orderStatus === "delivered";
  
  const { user } = useAuth();
  const { data: reviewsData } = useQuery({
    queryKey: ["product-reviews", productId],
    queryFn: () => getProductReviews(productId),
    enabled: isDelivered,
  });
  const existingReview = React.useMemo(() => 
    reviewsData?.reviews.find(r => r.userId === user?.id), 
  [reviewsData, user?.id]);

  const alreadyReviewed = reviewedProductIds.has(productId) || Boolean(existingReview);
  const showPickupBtn =
    Boolean(purchase.pickupCode) &&
    purchase.orderStatus !== "cancelled" &&
    purchase.orderStatus !== "delivered";

  const handleReorder = () => {
    if (isInCart) {
      router.push("/cart");
      return;
    }
    if (stock <= 0) return;
    addCartItem({
      productId,
      name: product.name,
      price,
      oldPrice: oldPrice || null,
      imageUrl: imageUri ?? null,
      stockQuantity: stock,
      quantity: 1,
    });
  };

  const handleToggleFav = () => {
    toggleFavorite({
      id: productId,
      name: product.name,
      price,
      oldPrice: oldPrice || null,
      imageUrl: imageUri ?? null,
      images: product.images,
      stockQuantity: stock,
    });
  };

  // ── Открыть модалку с кодом получения ────────────────────────────────────
  // Раньше тут был `router.push("/order-pickup")` на несуществующий маршрут —
  // кнопка молча падала. Теперь открываем in-app Modal на уровне экрана.
  const handleGoToPickup = () => {
    if (!purchase.pickupCode) return;
    onShowPickupCode(purchase);
  };

  const formattedDate = useMemo(
    () =>
      new Date(purchase.date).toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    [purchase.date],
  );

  return (
    <View style={styles.card}>
      {/* 1. Фото + бейдж статуса под ним (parity с web flex-shrink-0 column) */}
      <View style={styles.photoColumn}>
        <View style={styles.photoBox}>
          {discountPct > 0 ? (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>-{discountPct}%</Text>
            </View>
          ) : null}
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photoImage} />
          ) : (
            <View style={styles.photoPlaceholderWrap}>
              <ProductImagePlaceholder borderRadius={12} />
            </View>
          )}
        </View>
        {/* Бейдж статуса заказа — rounded-md, paddingX 8, paddingY 4, font 12/500 */}
        <View
          style={[styles.statusBadge, { backgroundColor: badge.bg }]}
        >
          <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
            {statusLabel(purchase.orderStatus)}
          </Text>
        </View>
      </View>

      {/* 2. Информация: имя + статус наличия + сердечко */}
      <View style={styles.infoColumn}>
        <TouchableOpacity
          onPress={() => router.push(`/product/${productId}` as any)}
          activeOpacity={0.7}
        >
          <Text style={[styles.productName, { color: palette.textMain }]} numberOfLines={2}>
            {product.name ?? `Товар #${productId}`}
          </Text>
        </TouchableOpacity>

        <Text style={styles.orderMeta}>
          Заказ №{purchase.orderId} · {formattedDate}
        </Text>

        <View style={styles.stockRow}>
          <Text
            style={[
              styles.stockText,
              { color: stock > 0 ? COLORS.stockGreen : COLORS.textMuted },
            ]}
          >
            {stock > 0 ? "В наличии" : "Нет в наличии"}
          </Text>
          <TouchableOpacity
            onPress={handleToggleFav}
            activeOpacity={0.7}
            style={[
              styles.heartBtn,
              isFav && { backgroundColor: "rgba(117, 13, 197, 0.1)" },
            ]}
            hitSlop={6}
          >
            <Ionicons
              name={isFav ? "heart" : "heart-outline"}
              size={18}
              color={isFav ? COLORS.purple : COLORS.textSub}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. Цена + рейтинг (для delivered) + основная кнопка */}
      <View style={styles.actionColumn}>
        {/* Звёзды только для delivered (parity с web: rating row visible only for delivered) */}
        {isDelivered ? (
          <View style={styles.ratingRow}>
            {alreadyReviewed ? (
              <StarRating
                rating={existingReview?.rating ?? 5}
                size={22}
                onRate={() => onReviewPress(purchase.item)}
              />
            ) : (
              <StarRating
                rating={0}
                size={22}
                onRate={() => onReviewPress(purchase.item)}
              />
            )}
          </View>
        ) : null}

        {/* Цена + старая цена */}
        <View style={styles.priceRow}>
          <Text style={styles.price}>{price.toLocaleString("ru-RU")} ₽</Text>
          {oldPrice > 0 ? (
            <Text style={styles.oldPrice}>
              {oldPrice.toLocaleString("ru-RU")} ₽
            </Text>
          ) : null}
        </View>

        {/* Кнопка действия — приоритет 1:1 с web Purchases.tsx */}
        {showPickupBtn ? (
          <TouchableOpacity
            style={styles.pickupBtn}
            onPress={handleGoToPickup}
            activeOpacity={0.85}
          >
            <Ionicons name="key-outline" size={16} color={COLORS.pickupText} />
            <Text style={styles.pickupBtnText}>Код получения</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.actionBtn,
              isInCart && styles.actionBtnInCart,
              !isInCart && stock <= 0 && styles.actionBtnOutOfStock,
            ]}
            onPress={handleReorder}
            disabled={!isInCart && stock <= 0}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.actionBtnText,
                isInCart && styles.actionBtnTextInCart,
                !isInCart && stock <= 0 && styles.actionBtnTextOutOfStock,
              ]}
            >
              {isInCart
                ? "В корзине"
                : stock <= 0
                  ? "Нет в наличии"
                  : "В корзину"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ─── Модалка «Код получения» ─────────────────────────────────────────────────
// Простая модалка: крупный код + кнопка «Закрыть». Раньше клик по «Код
// получения» вызывал router.push на несуществующий маршрут /order-pickup и
// кнопка казалась мёртвой — теперь показываем код прямо здесь.
const PickupCodeModal = ({
  purchase,
  onClose,
}: {
  purchase: Purchase;
  onClose: () => void;
}) => {
  const code = purchase.pickupCode ?? "";
  const deliveryLabel = deliveryTypeLabel(purchase.deliveryType);
  const address =
    purchase.deliveryAddress && purchase.deliveryAddress.trim().length > 0
      ? purchase.deliveryAddress
      : "—";
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.pickupModalContent}>
          <View style={styles.pickupHeader}>
            <Ionicons name="key" size={28} color={COLORS.pickupText} />
            <Text style={styles.pickupTitle}>Код получения заказа</Text>
          </View>
          <Text style={styles.pickupSubtitle}>
            Заказ №{purchase.orderId}. Покажите этот код в пункте выдачи или
            курьеру, чтобы получить покупку.
          </Text>

          {/* Информация о доставке — аккуратная серая карточка над кодом.
              Структура и порядок полей — как в web OrderPickup.tsx. */}
          <View style={styles.pickupInfoBox}>
            <View style={styles.pickupInfoRow}>
              <Ionicons
                name="cube-outline"
                size={18}
                color={COLORS.textSub}
                style={styles.pickupInfoIcon}
              />
              <View style={styles.pickupInfoTextWrap}>
                <Text style={styles.pickupInfoLabel}>Способ получения</Text>
                <Text style={styles.pickupInfoValue}>{deliveryLabel}</Text>
              </View>
            </View>
            <View style={styles.pickupInfoDivider} />
            <View style={styles.pickupInfoRow}>
              <Ionicons
                name="location-outline"
                size={18}
                color={COLORS.textSub}
                style={styles.pickupInfoIcon}
              />
              <View style={styles.pickupInfoTextWrap}>
                <Text style={styles.pickupInfoLabel}>
                  {purchase.deliveryType === "courier"
                    ? "Адрес доставки"
                    : "Адрес пункта выдачи"}
                </Text>
                <Text style={styles.pickupInfoValue}>{address}</Text>
              </View>
            </View>
          </View>

          <View style={styles.pickupCodeBox}>
            <Text style={styles.pickupCodeText} selectable>
              {code}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.pickupCloseBtn}
            onPress={onClose}
            activeOpacity={0.85}
          >
            <Text style={styles.pickupCloseBtnText}>Закрыть</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// ─── Модалка отзыва ──────────────────────────────────────────────────────────
const ReviewModal = ({
  item,
  onClose,
  onReviewed,
}: {
  item: ApiOrderItem;
  onClose: () => void;
  onReviewed: (productId: number) => void;
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  
  const { data: reviewsData, isLoading } = useQuery({
    queryKey: ["product-reviews", item.productId],
    queryFn: () => getProductReviews(item.productId),
  });

  const existingReview = React.useMemo(() => 
    reviewsData?.reviews.find(r => r.userId === user?.id), 
  [reviewsData, user?.id]);

  const [rating, setRating] = useState(0);
  const [pros, setPros] = useState("");
  const [cons, setCons] = useState("");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  React.useEffect(() => {
    if (existingReview) {
      setRating(existingReview.rating);
      setPros(existingReview.pros || "");
      setCons(existingReview.cons || "");
      if (existingReview.media?.[0]?.url) {
        setMediaUrl(existingReview.media[0].url);
      }
    }
  }, [existingReview]);

  const reviewMutation = useMutation({
    mutationFn: (dto: CreateReviewDto) => 
      existingReview
        ? updateReview(item.productId, existingReview.id, dto)
        : createReview(item.productId, dto),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["product-reviews", item.productId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["product", item.productId],
      });
      onReviewed(item.productId);
      onClose();
      Alert.alert("Успех", existingReview ? "Отзыв обновлен." : "Отзыв отправлен.");
    },
    onError: (error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        onReviewed(item.productId);
        onClose();
        Alert.alert("Отзыв уже есть", "Вы уже оставляли отзыв на этот товар.");
        return;
      }
      let message = "Не удалось отправить отзыв. Попробуйте позже.";
      if (isAxiosError(error)) {
        const data = error.response?.data as
          | { message?: string | string[] }
          | undefined;
        if (Array.isArray(data?.message)) message = data.message.join("\n");
        else if (typeof data?.message === "string") message = data.message;
      }
      Alert.alert("Ошибка", message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteReview(item.productId, existingReview!.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["product-reviews", item.productId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["product", item.productId],
      });
      onReviewed(item.productId); // Just to refresh state if needed, or clear the reviewed mark if handled externally
      onClose();
      Alert.alert("Успех", "Отзыв удален.");
    },
    onError: () => {
      Alert.alert("Ошибка", "Не удалось удалить отзыв.");
    },
  });

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Нет доступа к галерее',
        'Разрешите доступ к фотографиям в настройках устройства, чтобы прикрепить фото.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    
    setIsUploading(true);
    try {
      const asset = result.assets[0];
      const name = asset.fileName || asset.uri.split('/').pop() || 'photo.jpg';
      const type = asset.mimeType || 'image/jpeg';
      const response = await uploadFileApi({ uri: asset.uri, name, type });
      setMediaUrl(response.url);
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось загрузить фото.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = () => {
    if (rating < 1) {
      Alert.alert("Поставьте оценку", "Выберите от 1 до 5 звёзд.");
      return;
    }
    const dto: CreateReviewDto = {
      rating,
      ...(pros.trim() ? { pros: pros.trim() } : {}),
      ...(cons.trim() ? { cons: cons.trim() } : {}),
      ...(mediaUrl ? { mediaUrls: [mediaUrl] } : {}),
    };
    reviewMutation.mutate(dto);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalWrapper}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Написать отзыв: {item.product?.name ?? "товар"}
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={22} color={COLORS.textSub} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Оцените товар</Text>
              <View style={{ alignItems: "center", marginBottom: 24 }}>
                <StarRating rating={rating} onRate={setRating} size={36} />
              </View>

              <Text style={styles.fieldLabel}>Достоинства</Text>
              <TextInput
                style={styles.textArea}
                value={pros}
                onChangeText={setPros}
                multiline
                placeholder="Например: отличная камера"
                placeholderTextColor={COLORS.textSub}
              />

              <Text style={styles.fieldLabel}>Недостатки</Text>
              <TextInput
                style={styles.textArea}
                value={cons}
                onChangeText={setCons}
                multiline
                placeholder="Например: высокая цена"
                placeholderTextColor={COLORS.textSub}
              />



              <View style={{ marginBottom: 24, marginTop: 12 }}>
                {mediaUrl ? (
                  <View style={{ position: 'relative', width: 80, height: 80, borderRadius: 8, overflow: 'hidden' }}>
                    <Image source={{ uri: mediaUrl }} style={{ width: 80, height: 80 }} />
                    <TouchableOpacity 
                      style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 12, padding: 2 }}
                      onPress={() => setMediaUrl(null)}
                    >
                      <Ionicons name="close" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1, borderColor: COLORS.borderLight, borderRadius: 8, borderStyle: 'dashed' }}
                    onPress={pickImage}
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <ActivityIndicator size="small" color={COLORS.primary} style={{ marginRight: 8 }} />
                    ) : (
                      <Ionicons name="camera-outline" size={24} color={COLORS.textSub} style={{ marginRight: 8 }} />
                    )}
                    <Text style={{ color: COLORS.textSub, fontSize: 14 }}>
                      {isUploading ? 'Загрузка...' : 'Прикрепить фото'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {isLoading ? (
                <ActivityIndicator color={COLORS.primary} style={{ marginBottom: 20 }} />
              ) : (
                <View style={{ gap: 12 }}>
                  <TouchableOpacity
                    style={[
                      styles.saveBtn,
                      (reviewMutation.isPending || isUploading || deleteMutation.isPending) && { opacity: 0.7 },
                    ]}
                    onPress={handleSubmit}
                    disabled={reviewMutation.isPending || isUploading || deleteMutation.isPending}
                  >
                    {reviewMutation.isPending ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.saveBtnText}>{existingReview ? "Сохранить изменения" : "Отправить отзыв"}</Text>
                    )}
                  </TouchableOpacity>
                  
                  {existingReview && (
                    <TouchableOpacity
                      style={[
                        styles.saveBtn,
                        { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.errorRed },
                        (reviewMutation.isPending || isUploading || deleteMutation.isPending) && { opacity: 0.7 },
                      ]}
                      onPress={() => {
                        Alert.alert(
                          "Удаление отзыва",
                          "Вы уверены, что хотите удалить отзыв?",
                          [
                            { text: "Отмена", style: "cancel" },
                            { text: "Удалить", style: "destructive", onPress: () => deleteMutation.mutate() }
                          ]
                        );
                      }}
                      disabled={reviewMutation.isPending || isUploading || deleteMutation.isPending}
                    >
                      {deleteMutation.isPending ? (
                        <ActivityIndicator color={COLORS.errorRed} />
                      ) : (
                        <Text style={[styles.saveBtnText, { color: COLORS.errorRed }]}>Удалить отзыв</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

// ─── Нижняя навигация ─────────────────────────────────────────────────────────
const TabBarItem = ({
  iconName,
  label,
  isActive,
  onPress,
}: {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isActive?: boolean;
  onPress?: () => void;
}) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <Ionicons
      name={iconName}
      size={24}
      color={isActive ? COLORS.navActive : COLORS.navInactive}
    />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
      {label}
    </Text>
  </TouchableOpacity>
);

// ─── Главный экран ────────────────────────────────────────────────────────────
export default function OrderHistoryScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const [reviewItem, setReviewItem] = useState<ApiOrderItem | null>(null);
  const [reviewedIds, setReviewedIds] = useState<Set<number>>(new Set());
  // Покупка, для которой сейчас показываем модалку «Код получения».
  const [pickupPurchase, setPickupPurchase] = useState<Purchase | null>(null);

  const markReviewed = (productId: number) =>
    setReviewedIds((prev) => {
      if (prev.has(productId)) return prev;
      const next = new Set(prev);
      next.add(productId);
      return next;
    });

  const ordersQuery = useQuery({
    queryKey: ["my-orders"],
    queryFn: getMyOrders,
  });

  // Плоский отсортированный список покупок — копия web `purchases` useMemo.
  const purchases = useMemo<Purchase[]>(() => {
    if (!ordersQuery.data) return [];
    const flat = flattenOrdersToPurchases(ordersQuery.data);
    return flat.sort((a, b) => {
      const diff = priorityForSort(a.orderStatus) - priorityForSort(b.orderStatus);
      if (diff !== 0) return diff;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [ordersQuery.data]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <ScrollView
        style={[styles.container, { backgroundColor: palette.bgScreen }]}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View style={styles.headerWrap}>
          <Text style={styles.breadcrumbs}>Профиль / Покупки</Text>
          <View style={styles.titleRow}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backBtn}
              hitSlop={8}
            >
              <Ionicons
                name="chevron-back"
                size={28}
                color={palette.textMain}
              />
            </TouchableOpacity>
            <Text style={[styles.title, { color: palette.textMain }]}>
              {t("purchases.title")}
            </Text>
          </View>
        </View>

        {ordersQuery.isLoading ? (
          <View style={styles.statePad}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : ordersQuery.isError ? (
          <View style={styles.statePad}>
            <Text style={styles.errorText}>
              Не удалось загрузить покупки. Проверьте подключение и попробуйте
              снова.
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => ordersQuery.refetch()}
            >
              <Text style={styles.retryBtnText}>Повторить</Text>
            </TouchableOpacity>
          </View>
        ) : purchases.length > 0 ? (
          <View style={styles.list}>
            {purchases.map((p) => (
              <PurchaseCard
                key={p.id}
                purchase={p}
                onReviewPress={setReviewItem}
                onShowPickupCode={setPickupPurchase}
                reviewedProductIds={reviewedIds}
              />
            ))}
          </View>
        ) : (
          <View style={styles.statePad}>
            <Ionicons name="bag-outline" size={64} color={COLORS.textSub} />
            <Text style={styles.emptyText}>У вас пока нет покупок</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => router.push("/catalog")}
            >
              <Text style={styles.retryBtnText}>Перейти в каталог</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <View style={[styles.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
        <TabBarItem
          iconName="home-outline"
          label={t("header.home")}
          onPress={() => router.push("/home")}
        />
        <TabBarItem
          iconName="list-outline"
          label={t("header.catalog")}
          onPress={() => router.push("/catalog")}
        />
        <CartTabItem onPress={() => router.push("/cart")} />
        <TabBarItem
          iconName="heart-outline"
          label={t("header.favorites")}
          onPress={() => router.push("/favorites")}
        />
        <TabBarItem
          iconName="person"
          label={t("header.profile")}
          isActive
          onPress={() => router.push("/profile")}
        />
      </View>

      {reviewItem ? (
        <ReviewModal
          item={reviewItem}
          onClose={() => setReviewItem(null)}
          onReviewed={markReviewed}
        />
      ) : null}

      {pickupPurchase ? (
        <PickupCodeModal
          purchase={pickupPurchase}
          onClose={() => setPickupPurchase(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

// ─── Стили ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bgMain },
  container: { flex: 1 },

  headerWrap: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  breadcrumbs: { fontSize: 13, color: COLORS.textMuted, marginBottom: 12 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    marginBottom: 16,
  },
  backBtn: { marginRight: 8 },
  title: { fontSize: 24, fontWeight: "400", color: COLORS.textMain },

  // Состояния
  statePad: {
    paddingHorizontal: 24,
    paddingVertical: 60,
    alignItems: "center",
  },
  errorText: {
    fontSize: 14,
    color: COLORS.errorRed,
    textAlign: "center",
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSub,
    marginTop: 16,
    marginBottom: 24,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },

  // Лист карточек
  list: { paddingHorizontal: 16, gap: 16 },

  // Карточка одной покупки (parity: rounded-2xl bg-white p-4 gap-6 column on mobile)
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 16,
  },

  // Колонка фото + бейдж статуса
  photoColumn: { alignItems: "center", gap: 12 },
  photoBox: {
    width: 150,
    height: 150,
    backgroundColor: COLORS.productBg,
    borderRadius: 12,
    padding: 16,
    position: "relative",
    overflow: "hidden",
  },
  photoImage: { width: "100%", height: "100%", resizeMode: "contain" },
  photoPlaceholderWrap: { width: "100%", height: "100%" },
  // Бейдж скидки -N% — точная копия web absolute top-4 right-4 bg-yellow-500 text-black
  discountBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: BRAND.discountYellow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 1,
  },
  discountText: { color: COLORS.textMain, fontSize: 12, fontWeight: "600" },
  // Бейдж статуса — px-2 py-1 rounded-md text-xs font-medium на сайте
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: { fontSize: 12, fontWeight: "500" },

  // Колонка имени/наличия
  infoColumn: { gap: 12 },
  productName: {
    fontSize: 18,
    fontWeight: "400",
    color: COLORS.textMain,
    lineHeight: 24,
  },
  orderMeta: { fontSize: 12, color: COLORS.textMuted },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 4,
  },
  stockText: { fontSize: 13 },
  heartBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: BRAND.gray50,
    alignItems: "center",
    justifyContent: "center",
  },

  // Колонка цены/действий
  actionColumn: { gap: 12, alignItems: "stretch" },
  ratingRow: { flexDirection: "row", alignItems: "center" },
  reviewedRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  reviewedText: { fontSize: 13, color: COLORS.stockGreen, fontWeight: "500" },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 12,
    flexWrap: "wrap",
  },
  price: { fontSize: 22, fontWeight: "500", color: COLORS.textMain },
  oldPrice: {
    fontSize: 14,
    color: COLORS.textOldPrice,
    textDecorationLine: "line-through",
  },

  // Главная кнопка действия — height 44, rounded-xl, uppercase tracking-wider
  actionBtn: {
    height: 44,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnInCart: {
    backgroundColor: COLORS.inCartBg,
    borderWidth: 1,
    borderColor: COLORS.inCartBorder,
  },
  actionBtnOutOfStock: {
    backgroundColor: COLORS.outOfStockBg,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  actionBtnTextInCart: { color: COLORS.inCartText },
  actionBtnTextOutOfStock: { color: COLORS.outOfStockText },

  // Кнопка "Код получения" — outline зелёный
  pickupBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.pickupBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pickupBtnText: {
    color: COLORS.pickupText,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },

  // Tab bar
  tabBar: {
    flexDirection: "row",
    height: 80,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingBottom: Platform.OS === "ios" ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: BRAND.white,
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navLabel: { fontSize: 10, color: COLORS.navInactive, marginTop: 4 },
  navLabelActive: { color: COLORS.navActive, fontWeight: "600" },

  // Модалка отзыва
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalWrapper: { width: "100%", maxWidth: 480 },
  modalContent: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 20,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: COLORS.textMain,
    paddingRight: 12,
  },
  modalCloseBtn: { padding: 4 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textSub,
    marginBottom: 8,
  },
  textArea: {
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: COLORS.textMain,
    backgroundColor: BRAND.gray50,
    minHeight: 70,
    textAlignVertical: "top",
    marginBottom: 16,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "600" },

  // ── Модалка «Код получения» ─────────────────────────────────────────────
  pickupModalContent: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    alignItems: "stretch",
  },
  pickupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
    justifyContent: "center",
  },
  pickupTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.textMain,
    textAlign: "center",
  },
  pickupSubtitle: {
    fontSize: 14,
    color: COLORS.textSub,
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
  },
  // Информационный блок над кодом (способ получения + адрес)
  pickupInfoBox: {
    backgroundColor: BRAND.gray50,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
  },
  pickupInfoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  pickupInfoIcon: { marginTop: 2, marginRight: 12 },
  pickupInfoTextWrap: { flex: 1 },
  pickupInfoLabel: {
    fontSize: 12,
    color: COLORS.textSub,
    marginBottom: 2,
  },
  pickupInfoValue: {
    fontSize: 14,
    color: COLORS.textMain,
    fontWeight: "500",
    lineHeight: 20,
  },
  pickupInfoDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  pickupCodeBox: {
    backgroundColor: BRAND.gray50,
    borderWidth: 2,
    borderColor: COLORS.pickupBorder,
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginBottom: 24,
    alignItems: "center",
  },
  pickupCodeText: {
    fontSize: 32,
    fontWeight: "700",
    color: COLORS.pickupText,
    letterSpacing: 4,
    textAlign: "center",
  },
  pickupCloseBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  pickupCloseBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
