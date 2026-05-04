// ─── Карточка товара (parity с веб-версией) ──────────────────────────────────────────────
//
// Источники данных:
//   - GET /products/:id              — сам товар
//   - GET /products/:id/reviews      — отзывы + средний рейтинг
//   - POST /orders/buy-now           — "Купить в 1 клик"
//
// Корзина/избранное — реактивные Zustand-сторы. Авторизация — useAuthStore.

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ViewToken,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import { getProductById } from "@/shared/api/products.api";
import { usePalette } from "@/shared/store/theme.store";
import {
  buyNowOrder,
  type BuyNowDto,
} from "@/shared/api/orders.api";
import {
  getProductReviews,
  type Review,
} from "@/shared/api/reviews.api";
import { useAuthStore } from "@/shared/store/auth.store";
import { useCartStore } from "@/shared/store/cart.store";
import { useFavoritesStore } from "@/shared/store/favorites.store";
import type { Product } from "@/shared/types/product.types";

const COLORS = {
  bgMain: "#f8f8fa",
  bgCard: "#ffffff",
  primary: "#111b9e",
  textMain: "#000000",
  textSub: "#888888",
  textBlue: "#3b5bc1",
  borderGray: "#e5e5e5",
  navInactive: "#a0a0a0",
  navActive: "#2f45c5",
  starFilled: "#7942ed",
  starEmpty: "#d8d8d8",
  errorRed: "#d62e2e",
  heartActive: "#e11d48",
  stockGreen: "#2ecc71",
  stockGray: "#888888",
};

// ── Звёздный рейтинг (дробные значения округляем до ближайшей звезды) ──────────────
function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  // В отличие от веба в RN нет SVG-overflow-clip из коробки, поэтому
  // рисуем целые/полузакрашенные звёзды через иконки Ionicons.
  const safe = Math.max(0, Math.min(5, rating || 0));
  return (
    <View style={{ flexDirection: "row" }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const diff = safe - i;
        const name =
          diff >= 1 ? "star" : diff >= 0.5 ? "star-half" : "star-outline";
        return (
          <Ionicons
            key={i}
            name={name}
            size={size}
            color={diff > 0 ? COLORS.starFilled : COLORS.starEmpty}
            style={{ marginRight: 1 }}
          />
        );
      })}
    </View>
  );
}

function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ru-RU");
  } catch {
    return "";
  }
}

// Собирает URLs картинок: главная (imageUrl) + галерея images, без дубликатов.
function collectGalleryUrls(p: Product): string[] {
  const urls: string[] = [];
  if (p.imageUrl) urls.push(p.imageUrl);
  if (p.images?.length) {
    for (const img of [...p.images].sort((a, b) => a.sortOrder - b.sortOrder)) {
      if (!urls.includes(img.url)) urls.push(img.url);
    }
  }
  return urls;
}

// ── Карточка отзыва (в горизонтальной ленте блока «Отзывы») ───────────────────
function ReviewCard({
  review,
  onPhotoPress,
}: {
  review: Review;
  onPhotoPress?: (url: string) => void;
}) {
  const author = review.user.publicName ?? "—";
  const avatar = review.user.avatarUrl;

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewCardHeader}>
        <View style={styles.reviewAuthorBlock}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.reviewAvatar} />
          ) : (
            <View style={[styles.reviewAvatar, styles.reviewAvatarFallback]}>
              <Ionicons name="person" size={20} color="#a0a0a0" />
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.reviewAuthor} numberOfLines={1}>
              {author}
            </Text>
            <Stars rating={review.rating} size={12} />
          </View>
        </View>
        <Text style={styles.reviewDate}>
          {formatReviewDate(review.createdAt)}
        </Text>
      </View>

      <View style={styles.reviewBody}>
        {review.pros ? (
          <Text style={styles.reviewBodyText} numberOfLines={3}>
            <Text style={styles.reviewBodyLabel}>Плюсы: </Text>
            {review.pros}
          </Text>
        ) : null}
        {review.cons ? (
          <Text style={styles.reviewBodyText} numberOfLines={3}>
            <Text style={styles.reviewBodyLabel}>Минусы: </Text>
            {review.cons}
          </Text>
        ) : null}
        {!review.pros && !review.cons ? (
          <Text style={styles.reviewBodyEmpty}>Без комментариев</Text>
        ) : null}
      </View>

      {review.media.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          {review.media.map((m) => (
            <TouchableOpacity
              key={m.id}
              activeOpacity={0.85}
              onPress={() => onPhotoPress?.(m.url)}
            >
              <Image source={{ uri: m.url }} style={styles.reviewCardPhoto} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

// ── Lightbox: полноэкранная галерея фото из отзывов ───────────────────────────
function ReviewsLightbox({
  photos,
  initialIndex,
  visible,
  onClose,
}: {
  photos: string[];
  initialIndex: number;
  visible: boolean;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<string>>(null);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  // При открытии / смене initialIndex — выравниваем FlatList на нужный слайд.
  React.useEffect(() => {
    if (visible) {
      setCurrentIndex(initialIndex);
      // setTimeout разрешает FlatList сначала смонтироваться.
      const t = setTimeout(() => {
        listRef.current?.scrollToIndex({ index: initialIndex, animated: false });
      }, 0);
      return () => clearTimeout(t);
    }
  }, [visible, initialIndex]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setCurrentIndex(viewableItems[0].index);
      }
    },
  ).current;

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const getItemLayout = useCallback(
    (_: ArrayLike<string> | null | undefined, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width],
  );

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <View style={styles.lightboxRoot}>
        <FlatList
          ref={listRef}
          data={photos}
          keyExtractor={(url, i) => `${url}-${i}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          getItemLayout={getItemLayout}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          renderItem={({ item }) => (
            <View style={[styles.lightboxSlide, { width, height }]}>
              <Image
                source={{ uri: item }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
            </View>
          )}
        />

        {/* Кнопка закрытия */}
        <TouchableOpacity
          style={styles.lightboxClose}
          onPress={onClose}
          hitSlop={12}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>

        {/* Счётчик слайдов (только при >1 фото) */}
        {photos.length > 1 && (
          <View style={styles.lightboxCounter} pointerEvents="none">
            <Text style={styles.lightboxCounterText}>
              {currentIndex + 1} / {photos.length}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

// ── Bottom Sheet: «Купить в 1 клик» ───────────────────────────────────────────────
//
// Минимальная форма: Имя / Телефон / Адрес. Отправляет POST /orders/buy-now
// с deliveryType=courier, paymentMethod=cash_on_delivery. Контактные данные
// прокидываются в deliveryAddress — бэкендный DTO их выделенными полями не принимает,
// а для оператора информация должна быть видна.
function BuyNowSheet({
  visible,
  onClose,
  product,
  isAuthenticated,
  onLoginRequired,
}: {
  visible: boolean;
  onClose: () => void;
  product: Product;
  isAuthenticated: boolean;
  onLoginRequired: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const buyNowMutation = useMutation({
    mutationFn: async (dto: BuyNowDto) => {
      if (!isAuthenticated) throw new Error("UNAUTHENTICATED");
      return buyNowOrder(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-orders"] });
      onClose();
      Alert.alert(
        "Заказ оформлен",
        "Мы перезвоним вам в ближайшее время для подтверждения.",
        [
          {
            text: "К моим заказам",
            onPress: () => router.push("/order-history"),
          },
          { text: "ОК", style: "cancel" },
        ],
      );
    },
    onError: (error: unknown) => {
      if (error instanceof Error && error.message === "UNAUTHENTICATED") {
        Alert.alert(
          "Войдите в аккаунт",
          "Чтобы оформить заказ, необходимо войти или зарегистрироваться.",
          [
            { text: "Отмена", style: "cancel" },
            { text: "Войти", onPress: onLoginRequired },
          ],
        );
        return;
      }
      let message = "Не удалось оформить заказ. Попробуйте ещё раз.";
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

  const handleSubmit = () => {
    if (!name.trim()) {
      Alert.alert("Укажите имя", "Пожалуйста, введите ваше имя.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      Alert.alert(
        "Проверьте телефон",
        "Введите корректный номер телефона.",
      );
      return;
    }
    if (!address.trim()) {
      Alert.alert(
        "Укажите адрес",
        "Напишите адрес доставки (город, улица, дом, квартира).",
      );
      return;
    }
    // Склеиваем контактные данные в deliveryAddress — оператор
    // увидит их в админке и перезвонит клиенту.
    const fullAddress = `${address.trim()}. Контакт: ${name.trim()}, ${phone.trim()}`;
    buyNowMutation.mutate({
      productId: product.id,
      quantity: 1,
      deliveryType: "courier",
      deliveryAddress: fullAddress,
      paymentMethod: "cash_on_delivery",
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.sheetOverlay}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.sheetBackdrop}
          onPress={onClose}
        />
        <View style={styles.sheetContainer}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Купить в 1 клик</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={24} color={COLORS.textMain} />
            </TouchableOpacity>
          </View>

          <View style={styles.sheetProductRow}>
            {product.imageUrl ? (
              <Image
                source={{ uri: product.imageUrl }}
                style={styles.sheetProductImg}
              />
            ) : (
              <View
                style={[
                  styles.sheetProductImg,
                  { alignItems: "center", justifyContent: "center" },
                ]}
              >
                <Ionicons name="image-outline" size={24} color="#cfcfcf" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetProductName} numberOfLines={2}>
                {product.name}
              </Text>
              <Text style={styles.sheetProductPrice}>
                {product.price.toLocaleString("ru-RU")} ₽
              </Text>
            </View>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 320 }}
          >
            <Text style={styles.sheetLabel}>Имя</Text>
            <TextInput
              style={styles.sheetInput}
              value={name}
              onChangeText={setName}
              placeholder="Иван"
              placeholderTextColor={COLORS.textSub}
            />
            <Text style={styles.sheetLabel}>Телефон</Text>
            <TextInput
              style={styles.sheetInput}
              value={phone}
              onChangeText={setPhone}
              placeholder="+7 999 123 45 67"
              placeholderTextColor={COLORS.textSub}
              keyboardType="phone-pad"
            />
            <Text style={styles.sheetLabel}>Адрес доставки</Text>
            <TextInput
              style={[styles.sheetInput, { height: 64 }]}
              value={address}
              onChangeText={setAddress}
              placeholder="Город, улица, дом, квартира"
              placeholderTextColor={COLORS.textSub}
              multiline
              textAlignVertical="top"
            />
          </ScrollView>

          <Text style={styles.sheetHint}>
            Оплата при получении. Оператор перезвонит вам для подтверждения заказа.
          </Text>

          <TouchableOpacity
            style={[
              styles.sheetSubmit,
              buyNowMutation.isPending && { opacity: 0.7 },
            ]}
            onPress={handleSubmit}
            disabled={buyNowMutation.isPending}
            activeOpacity={0.85}
          >
            {buyNowMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.sheetSubmitText}>Оформить заказ</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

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

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const productId = Number(id);

  const productQuery = useQuery({
    queryKey: ["product", productId],
    queryFn: () => getProductById(productId),
    enabled: Number.isFinite(productId) && productId > 0,
  });

  // Реактивные подписки на сторы — карточка обновится сразу после
  // добавления/удаления через любой другой экран.
  const inCart = useCartStore((s) =>
    s.items.some((i) => i.productId === productId),
  );
  const isFav = useFavoritesStore((s) =>
    s.items.some((i) => i.id === productId),
  );
  const addCart = useCartStore((s) => s.addItem);
  const toggleFav = useFavoritesStore((s) => s.toggleFavorite);
  const isAuthenticated = useAuthStore((s) => Boolean(s.accessToken));

  const [activeImage, setActiveImage] = useState(0);
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  // null = lightbox закрыт. Число — стартовый индекс в allReviewPhotos.
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Отзывы по товару
  const reviewsQuery = useQuery({
    queryKey: ["product-reviews", productId],
    queryFn: () => getProductReviews(productId),
    enabled: Number.isFinite(productId) && productId > 0,
  });
  const reviews = reviewsQuery.data?.reviews ?? [];
  const reviewCount = reviewsQuery.data?.reviewCount ?? 0;
  const averageRating = reviewsQuery.data?.averageRating ?? 0;

  // Все фото из отзывов — для верхней ленты (как на вебе).
  const allReviewPhotos = useMemo(
    () => reviews.flatMap((r) => r.media.map((m) => m.url)),
    [reviews],
  );

  // Открыть lightbox на конкретном URL — находим его в общем массиве фото.
  // Если не нашли (маловероятно), открываем на первом.
  const openLightboxByUrl = useCallback(
    (url: string) => {
      const idx = allReviewPhotos.indexOf(url);
      setLightboxIndex(idx >= 0 ? idx : 0);
    },
    [allReviewPhotos],
  );

  if (productQuery.isLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerScreen]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </SafeAreaView>
    );
  }

  if (productQuery.isError || !productQuery.data) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerScreen]}>
        <Text style={styles.errorText}>
          Не удалось загрузить товар. Проверьте подключение и попробуйте снова.
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => productQuery.refetch()}
        >
          <Text style={styles.retryBtnText}>Повторить</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const product = productQuery.data;
  const gallery = collectGalleryUrls(product);
  const inStock = product.stockQuantity > 0;
  const mainImage = gallery[activeImage] ?? gallery[0];

  const discount =
    product.discountPercent ??
    (product.oldPrice && product.oldPrice > product.price
      ? Math.round(
          ((product.oldPrice - product.price) / product.oldPrice) * 100,
        )
      : null);

  const handleAddToCart = () => {
    if (inCart) {
      router.push("/cart");
      return;
    }
    addCart({
      productId: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      imageUrl: mainImage ?? null,
      stockQuantity: product.stockQuantity,
      quantity: 1,
    });
  };

  const handleToggleFav = () => {
    toggleFav({
      id: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      imageUrl: mainImage ?? null,
      images: product.images,
      stockQuantity: product.stockQuantity,
    });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: palette.bgScreen }]}>
        <Text style={[styles.breadcrumb, { color: palette.textSub }]}>
          {t('product.breadcrumbHome')} / {product.category?.name ?? "Товары"} / {t('product.breadcrumbCard')}
        </Text>
        <View style={styles.headerTitleRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={palette.textMain} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.textMain }]} numberOfLines={1}>
            {product.name}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Главная картинка */}
        <View style={styles.imageContainer}>
          {mainImage ? (
            <Image source={{ uri: mainImage }} style={styles.productImage} />
          ) : (
            <View style={[styles.productImage, styles.imagePlaceholder]}>
              <Ionicons name="image-outline" size={64} color="#cfcfcf" />
            </View>
          )}

          {discount ? (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>-{discount}%</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.heartButton}
            onPress={handleToggleFav}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isFav ? "heart" : "heart-outline"}
              size={24}
              color={isFav ? COLORS.heartActive : COLORS.textMain}
            />
          </TouchableOpacity>
        </View>

        {/* Миниатюры галереи (если фоток больше одной) */}
        {gallery.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
          >
            {gallery.map((url, idx) => (
              <TouchableOpacity
                key={url}
                onPress={() => setActiveImage(idx)}
                activeOpacity={0.8}
                style={[
                  styles.thumb,
                  idx === activeImage && styles.thumbActive,
                ]}
              >
                <Image source={{ uri: url }} style={styles.thumbImage} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Название */}
        <Text style={[styles.productName, { color: palette.textMain }]}>{product.name}</Text>
        <View style={styles.metaRow}>
          <Text style={[styles.sku, { color: palette.textSub }]}>Артикул: {product.sku}</Text>
          {reviewCount > 0 && (
            <View style={styles.ratingInline}>
              <Stars rating={averageRating} size={14} />
              <Text style={styles.ratingInlineText}>
                {averageRating.toFixed(1)} · {reviewCount}
                {reviewCount === 1
                  ? " отзыв"
                  : reviewCount < 5
                    ? " отзыва"
                    : " отзывов"}
              </Text>
            </View>
          )}
        </View>

        {/* Цены + бейдж скидки */}
        <View style={styles.priceBlock}>
          <Text style={[styles.priceMain, { color: palette.textMain }]}>
            {product.price.toLocaleString("ru-RU")} ₽
          </Text>
          {product.oldPrice && product.oldPrice > product.price ? (
            <Text style={[styles.priceOld, { color: palette.textSub }]}>
              {product.oldPrice.toLocaleString("ru-RU")} ₽
            </Text>
          ) : null}
          {discount ? (
            <View style={styles.priceDiscountBadge}>
              <Text style={styles.priceDiscountBadgeText}>−{discount}%</Text>
            </View>
          ) : null}
        </View>

        <Text
          style={[
            styles.stockText,
            { color: inStock ? COLORS.stockGreen : COLORS.stockGray },
          ]}
        >
          {inStock
            ? `В наличии: ${product.stockQuantity} шт.`
            : "Нет в наличии"}
        </Text>

        {/* Описание */}
        {product.description ? (
          <View style={styles.sectionContainer}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>Описание</Text>
            <Text style={[styles.descriptionText, { color: palette.textMain }]}>{product.description}</Text>
          </View>
        ) : null}

        {/* Характеристики (первые 5 — остальные по кнопке) */}
        {product.attributeValues && product.attributeValues.length > 0 ? (
          <View style={styles.sectionContainer}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('product.specs')}</Text>
            <View style={styles.specsList}>
              {(showAllSpecs
                ? product.attributeValues
                : product.attributeValues.slice(0, 5)
              ).map((av, index) => (
                <View key={index} style={styles.specRow}>
                  <Text style={[styles.specLabel, { color: palette.textSub }]} numberOfLines={2}>
                    {av.attribute.name}
                    {av.attribute.unit ? `, ${av.attribute.unit}` : ""}:
                  </Text>
                  <View style={[styles.specLine, { borderBottomColor: palette.border }]} />
                  <Text style={[styles.specValue, { color: palette.textMain }]} numberOfLines={2}>
                    {av.value}
                  </Text>
                </View>
              ))}
            </View>
            {product.attributeValues.length > 5 && (
              <TouchableOpacity
                onPress={() => setShowAllSpecs((v) => !v)}
                style={styles.specToggle}
              >
                <Text style={styles.specToggleText}>
                  {showAllSpecs
                    ? "Скрыть характеристики"
                    : `Показать все (${product.attributeValues.length})`}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}

        {/* Отзывы */}
        <View style={styles.sectionContainer}>
          <View style={styles.reviewsHeaderRow}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{t('product.reviews')}</Text>
            {reviewCount > 0 && (
              <Text style={styles.reviewsCount}>
                {reviewCount}
                {reviewCount === 1
                  ? " отзыв"
                  : reviewCount < 5
                    ? " отзыва"
                    : " отзывов"}
              </Text>
            )}
          </View>

          {reviewsQuery.isLoading ? (
            <View style={styles.reviewsCard}>
              <ActivityIndicator color={COLORS.primary} />
            </View>
          ) : reviewCount === 0 ? (
            // Плейсхолдер «Станьте первым» — фиолетовый блок, как на вебе.
            <View style={styles.reviewsPlaceholder}>
              <View style={styles.reviewsAvgRow}>
                <Text style={styles.reviewsAvgNumber}>0.0</Text>
                <Stars rating={0} size={22} />
              </View>
              <Text style={styles.reviewsPlaceholderText}>
                Пока нет отзывов. Станьте первым!
              </Text>
            </View>
          ) : (
            <View style={styles.reviewsCard}>
              {/* Горизонтальная лента фото из отзывов — тап по любой открывает lightbox */}
              {allReviewPhotos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.reviewsPhotoStrip}
                >
                  {allReviewPhotos.map((url, i) => (
                    <TouchableOpacity
                      key={`${url}-${i}`}
                      activeOpacity={0.85}
                      onPress={() => setLightboxIndex(i)}
                    >
                      <Image source={{ uri: url }} style={styles.reviewPhoto} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Общий рейтинг */}
              <View style={styles.reviewsAvgRow}>
                <Text style={styles.reviewsAvgNumber}>
                  {averageRating.toFixed(1)}
                </Text>
                <Stars rating={averageRating} size={22} />
              </View>

              {/* Карточки отзывов */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.reviewsList}
              >
                {reviews.map((review) => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    onPhotoPress={openLightboxByUrl}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={{ height: 140 }} />
      </ScrollView>

      {/* Липкая нижняя панель — две CTA: «В корзину» + «Купить в 1 клик» */}
      <View
        style={[
          styles.bottomPurchaseBar,
          { backgroundColor: palette.bgCard, borderTopColor: palette.border },
        ]}
      >
        <View style={styles.bottomPriceCol}>
          <Text style={[styles.priceText, { color: palette.textMain }]}>
            {product.price.toLocaleString("ru-RU")} ₽
          </Text>
          {product.oldPrice && product.oldPrice > product.price ? (
            <Text style={[styles.priceOldSmall, { color: palette.textSub }]}>
              {product.oldPrice.toLocaleString("ru-RU")} ₽
            </Text>
          ) : null}
        </View>
        <View style={styles.bottomBtnCol}>
          <TouchableOpacity
            style={[
              styles.buyButton,
              inCart && styles.buyButtonInCart,
              !inStock && !inCart && styles.buyButtonDisabled,
            ]}
            onPress={handleAddToCart}
            disabled={!inStock && !inCart}
            activeOpacity={0.85}
          >
            {inCart ? (
              <>
                <Ionicons
                  name="checkmark"
                  size={16}
                  color="#fff"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.buyButtonText}>{t('product.inCart')}</Text>
              </>
            ) : (
              <Text style={styles.buyButtonText}>{t('product.addToCart')}</Text>
            )}
          </TouchableOpacity>
          {inStock && (
            <TouchableOpacity
              style={styles.buyNowButton}
              onPress={() =>
                router.push({
                  pathname: '/checkout',
                  params: {
                    type: 'one-click',
                    productId: String(product.id),
                    totalPrice: String(product.price),
                    totalOldPrice: String(product.oldPrice ?? product.price),
                  },
                })
              }
              activeOpacity={0.85}
            >
              <Text style={styles.buyNowButtonText}>{t('product.buyNow')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Полноэкранный просмотр фото из отзывов */}
      <ReviewsLightbox
        photos={allReviewPhotos}
        initialIndex={lightboxIndex ?? 0}
        visible={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />

      {/* Нижняя навигация */}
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
          iconName="person-outline"
          label={t("header.profile")}
          onPress={() => router.push("/profile")}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bgMain },
  centerScreen: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 14,
    color: COLORS.errorRed,
    textAlign: "center",
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },

  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: COLORS.bgMain,
  },
  breadcrumb: { fontSize: 12, color: COLORS.textSub, marginBottom: 8 },
  headerTitleRow: { flexDirection: "row", alignItems: "center" },
  backBtn: { marginRight: 8 },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textMain,
    flex: 1,
  },

  container: { flex: 1, paddingHorizontal: 16 },

  imageContainer: {
    width: "100%",
    height: 350,
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    position: "relative",
    padding: 16,
  },
  productImage: { width: "100%", height: "100%", resizeMode: "contain" },
  imagePlaceholder: {
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
  },
  discountBadge: {
    position: "absolute",
    top: 16,
    left: 16,
    backgroundColor: "#ffcc00",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountBadgeText: { fontSize: 13, fontWeight: "bold", color: "#000" },
  heartButton: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: "#f5f5f5",
    padding: 8,
    borderRadius: 12,
  },

  thumbStrip: { gap: 8, paddingBottom: 8, marginBottom: 12 },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderGray,
    backgroundColor: COLORS.bgCard,
    padding: 4,
    marginRight: 8,
  },
  thumbActive: { borderColor: COLORS.primary, borderWidth: 2 },
  thumbImage: { width: "100%", height: "100%", resizeMode: "contain" },

  productName: {
    fontSize: 22,
    fontWeight: "600",
    color: COLORS.textMain,
    marginBottom: 6,
    lineHeight: 28,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 12,
  },
  sku: { fontSize: 12, color: COLORS.textSub },
  ratingInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ratingInlineText: { fontSize: 12, color: COLORS.textSub },

  priceBlock: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
    marginBottom: 8,
  },
  priceMain: {
    fontSize: 26,
    fontWeight: "700",
    color: COLORS.textMain,
    letterSpacing: -0.3,
  },
  priceOld: {
    fontSize: 14,
    color: COLORS.textSub,
    textDecorationLine: "line-through",
  },
  priceDiscountBadge: {
    backgroundColor: "#FFB42B",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priceDiscountBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#000000",
  },
  stockText: { fontSize: 13, marginBottom: 16, fontWeight: "500" },

  sectionContainer: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textMain,
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 14,
    color: COLORS.textMain,
    lineHeight: 20,
  },

  specsList: { marginBottom: 8 },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 8,
  },
  specLabel: { fontSize: 14, color: COLORS.textSub, flexShrink: 1 },
  specLine: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
    marginHorizontal: 8,
    position: "relative",
    top: -4,
  },
  specValue: {
    fontSize: 14,
    color: COLORS.textMain,
    flexShrink: 0,
    maxWidth: "50%",
    textAlign: "right",
  },
  specToggle: { paddingVertical: 6 },
  specToggleText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "500",
  },

  // ── Отзывы ───────────────────────────────────────────────────────────────────────
  reviewsHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 12,
  },
  reviewsCount: { fontSize: 13, color: COLORS.textSub },
  reviewsCard: {
    backgroundColor: "#E8E5FF",
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  reviewsPlaceholder: {
    backgroundColor: "#E8E5FF",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 8,
  },
  reviewsPlaceholderText: {
    fontSize: 14,
    color: "#454545",
    textAlign: "center",
  },
  reviewsAvgRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reviewsAvgNumber: {
    fontSize: 32,
    fontWeight: "600",
    color: COLORS.textMain,
  },
  reviewsPhotoStrip: { gap: 8, paddingRight: 8 },
  reviewPhoto: {
    width: 110,
    height: 110,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  reviewsList: { gap: 12, paddingRight: 8 },
  reviewCard: {
    width: 240,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  reviewCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  reviewAuthorBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f0f0f0",
  },
  reviewAvatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAuthor: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.textMain,
  },
  reviewDate: { fontSize: 11, color: "#ababab" },
  reviewBody: { gap: 4 },
  reviewBodyText: {
    fontSize: 13,
    color: "#454545",
    lineHeight: 18,
  },
  reviewBodyLabel: { fontWeight: "600", color: COLORS.textMain },
  reviewBodyEmpty: {
    fontSize: 13,
    color: COLORS.textSub,
    fontStyle: "italic",
  },
  reviewCardPhoto: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "#f0f0f0",
  },

  // ── Lightbox ───────────────────────────────────────────────────────────────────────────────
  lightboxRoot: {
    flex: 1,
    backgroundColor: "#000",
  },
  lightboxSlide: {
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxImage: {
    width: "100%",
    height: "100%",
  },
  lightboxClose: {
    position: "absolute",
    top: Platform.OS === "ios" ? 56 : 28,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  lightboxCounter: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 48 : 32,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  lightboxCounterText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    fontWeight: "500",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 12,
    overflow: "hidden",
  },

  bottomPurchaseBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: COLORS.borderGray,
    gap: 12,
  },
  bottomPriceCol: { flexShrink: 1 },
  bottomBtnCol: { flex: 1, gap: 6, alignItems: "stretch" },
  priceText: { fontSize: 20, fontWeight: "700", color: COLORS.textMain },
  priceOldSmall: {
    fontSize: 12,
    color: COLORS.textSub,
    textDecorationLine: "line-through",
  },
  buyButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buyButtonInCart: { backgroundColor: "#16a34a" },
  buyButtonDisabled: { backgroundColor: "#cccccc" },
  buyButtonText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  buyNowButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buyNowButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "600",
  },

  // ── Bottom Sheet (Купить в 1 клик) ──────────────────────────────────────────
  sheetOverlay: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheetContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 32 : 20,
    gap: 12,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#dcdcdc",
    marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textMain,
  },
  sheetProductRow: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#f6f6f6",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  sheetProductImg: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#fff",
    resizeMode: "contain",
  },
  sheetProductName: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.textMain,
  },
  sheetProductPrice: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textMain,
    marginTop: 2,
  },
  sheetLabel: {
    fontSize: 13,
    color: COLORS.textSub,
    marginTop: 8,
    marginBottom: 4,
  },
  sheetInput: {
    backgroundColor: "#f1f2f6",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textMain,
  },
  sheetHint: {
    fontSize: 12,
    color: COLORS.textSub,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 4,
  },
  sheetSubmit: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  sheetSubmitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },

  tabBar: {
    flexDirection: "row",
    height: 80,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingBottom: Platform.OS === "ios" ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#f8f8f8",
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navLabel: { fontSize: 10, color: COLORS.navInactive, marginTop: 4 },
  navLabelActive: { color: COLORS.navActive, fontWeight: "600" },
});
