// ─── ProductCard (новая версия для shared/store) ──────────────────────────────
//
// Карточка товара, работающая с реальным типом Product из бэкенда и новыми
// Zustand-сторами `shared/store/cart.store` + `shared/store/favorites.store`.
//
// Старый `home/catalog`-ProductCard использовал mock-данные (id: string, image,
// и т.п.) и старые in-memory сторы. Эта версия — единый источник правды для
// мигрированных экранов.

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useTranslation } from "react-i18next";

import ProductImagePlaceholder from "@/components/ProductImagePlaceholder";
import { useCartStore } from "@/shared/store/cart.store";
import { useFavoritesStore } from "@/shared/store/favorites.store";
import { usePalette } from "@/shared/store/theme.store";
import { BRAND } from "@/shared/theme/colors";
import type { Product } from "@/shared/types/product.types";

// Фирменная палитра GGG — синхронизирована с web tailwind.config.ts через BRAND.
const COLORS = {
  bgCard: BRAND.white,
  primary: BRAND.blue, // ggg-blue #091D9E
  textMain: BRAND.gray600,
  textOldPrice: BRAND.gray300,
  stockGreen: "#22C55E", // green-500 — совпадает с web text-green-500
  stockGray: BRAND.gray300,
  discountYellow: BRAND.discountYellow,
  heart: BRAND.purple, // ggg-purple #750DC5 — как на вебе
  heartBg: "rgba(117, 13, 197, 0.1)", // #750DC5/10 — фон сердечка в активном состоянии
  heartIdleBg: BRAND.gray50,
};

interface Props {
  product: Product;
  cardWidth?: number;
  style?: StyleProp<ViewStyle>;
  /** Скрыть бейдж "NEW" — используется в разделах, где бейдж был бы
   *  избыточным (например, на главной в блоке "Новинки" — все товары там и
   *  так новинки, дублировать бейдж на каждой карточке не нужно). 1:1 с web. */
  hideNewBadge?: boolean;
}

/** Проверяем, что URL похож на настоящий, который React Native сможет загрузить.
 * RN не всегда вызывает onError для относительных/пустых путей, поэтому
 * отсеиваем их здесь и сразу рисуем плейсхолдер. */
function isLoadableUri(uri: string | undefined | null): uri is string {
  if (!uri) return false;
  const trimmed = uri.trim();
  if (trimmed.length === 0) return false;
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("file://") ||
    trimmed.startsWith("data:")
  );
}

/** Извлекаем главное изображение: imageUrl или первый элемент images. Пустые строки
 * отбрасываем на уровне проверки (бэкенд иногда отдаёт imageUrl=""). */
function pickImage(p: Product): string | undefined {
  if (p.imageUrl && p.imageUrl.trim().length > 0) return p.imageUrl.trim();
  const main = p.images?.find((i) => i.isMain) ?? p.images?.[0];
  if (main?.url && main.url.trim().length > 0) return main.url.trim();
  return undefined;
}

export default function ProductCard({
  product,
  cardWidth,
  style,
  hideNewBadge = false,
}: Props) {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();

  // Реактивное состояние из сторов — карточка перерисуется при любом изменении
  const inCart = useCartStore((s) =>
    s.items.some((i) => i.productId === product.id),
  );
  const isFav = useFavoritesStore((s) =>
    s.items.some((i) => i.id === product.id),
  );
  const addItem = useCartStore((s) => s.addItem);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  const inStock = product.stockQuantity > 0;
  const imageUri = pickImage(product);

  // ─── ЖЁСТКАЯ ПЕРЕЗАПИСЬ FALLBACK ─────────────────────────────────────────
  // Если картинка не загрузилась (404, CORS, broken URL) — onError сработает
  // и мы покажем плейсхолдер. console.log — чтобы в Metro/Expo-логе видеть,
  // что именно отвалилось.
  const [imageError, setImageError] = React.useState(false);
  React.useEffect(() => {
    // Сбрасываем флаг при смене самого URI (актуально в горизонтальных list'ах,
    // где компонент переиспользуется с новым товаром).
    setImageError(false);
  }, [imageUri]);

  const handleImageError = React.useCallback(
    (e: { nativeEvent?: { error?: string } }) => {
      console.log(
        "[ProductCard] Image load error",
        imageUri,
        e?.nativeEvent?.error,
      );
      setImageError(true);
    },
    [imageUri],
  );

  const discount =
    product.discountPercent ??
    (product.oldPrice && product.oldPrice > product.price
      ? Math.round(
          ((product.oldPrice - product.price) / product.oldPrice) * 100,
        )
      : null);

  // Бейдж "NEW" — та же логика, что в web Catalog.tsx (брекпоинт mobile-grid):
  //   `!oldPrice && stockQuantity > 0` ⇒ новинка.
  // Дополнительно:
  //   - если вычислен бейдж скидки (`discount`), он имеет приоритет — NEW не показываем.
  //   - если родитель выставил `hideNewBadge` (напр. секция "Новинки" на главной),
  //     бейдж выключается — чтобы не дублировать лейбл секции. 1:1 с вебом.
  const isNew =
    !hideNewBadge &&
    !product.oldPrice &&
    product.stockQuantity > 0 &&
    !discount;

  const handleAddToCart = () => {
    if (inCart) {
      router.push("/cart");
      return;
    }
    addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      imageUrl: imageUri ?? null,
      stockQuantity: product.stockQuantity,
      quantity: 1,
    });
  };

  // Оптимистично: toggleFavorite сначала синхронно делает set() в Zustand
  // (re-render с закрашенным сердечком в этом же тике через подписку
  //  useFavoritesStore((s) => s.items.some(...))), и ТОЛЬКО ПОТОМ в фоне
  // отправляет POST /favorites/toggle/:id. Если сеть лежит — UI всё равно
  // показывает изменение; ре-синхронизация произойдёт при следующей
  // гидратации через useHydrateUserData.
  const handleToggleFav = () => {
    toggleFavorite({
      id: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      imageUrl: imageUri ?? null,
      images: product.images,
      stockQuantity: product.stockQuantity,
    });
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: palette.bgCard },
        cardWidth ? { width: cardWidth } : null,
        style,
      ]}
      activeOpacity={0.85}
      onPress={() => router.push(`/product/${product.id}` as any)}
    >
      {/* DISCOUNT (top-right) — главный бейдж, всегда в правом верхнем углу */}
      {discount ? (
        <View style={styles.discountBadge}>
          <Text style={styles.discountText}>-{discount}%</Text>
        </View>
      ) : null}

      {/* NEW (top-right) — стоит ПОД скидкой, чтобы не накладываться. На
          практике одновременно их быть не может (см. формулу `isNew`), но
          fallback-позиционирование оставляем на случай будущего изменения
          логики. */}
      {isNew ? (
        <View style={styles.newBadge}>
          <Text style={styles.newBadgeText}>NEW</Text>
        </View>
      ) : null}

      {/* Картинка продукта — если URI валиден и загружается. Иначе рисуем фирменный
          плейсхолдер (копия веб placeholder.svg через react-native-svg). */}
      {isLoadableUri(imageUri) && !imageError ? (
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          onError={handleImageError}
        />
      ) : (
        <View style={styles.imagePlaceholderWrap}>
          <ProductImagePlaceholder borderRadius={8} />
        </View>
      )}

      <Text style={[styles.name, { color: palette.textMain }]} numberOfLines={2}>
        {product.name}
      </Text>

      <View style={styles.priceRow}>
        <Text style={[styles.price, { color: palette.textMain }]}>
          {product.price.toLocaleString("ru-RU")} ₽
        </Text>
        {product.oldPrice ? (
          <Text style={[styles.oldPrice, { color: palette.textSubtle }]}>
            {product.oldPrice.toLocaleString("ru-RU")} ₽
          </Text>
        ) : null}
      </View>

      <View style={styles.statusRow}>
        <Text
          style={[
            styles.stockText,
            { color: inStock ? COLORS.stockGreen : palette.textSub },
          ]}
        >
          {inStock ? t("product.inStock") : t("product.outOfStock")}
        </Text>
        <TouchableOpacity
          onPress={handleToggleFav}
          activeOpacity={0.7}
          style={[styles.heartBtn, { backgroundColor: palette.bgScreen }]}
          hitSlop={8}
        >
          <Ionicons
            name={isFav ? "heart" : "heart-outline"}
            size={20}
            color={isFav ? COLORS.heart : palette.textMain}
          />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[
          styles.cartBtn,
          inCart && { backgroundColor: "#16A34A" }, // green-600, как web bg-green-600
          !inStock && !inCart && { backgroundColor: BRAND.gray200 },
        ]}
        onPress={handleAddToCart}
        disabled={!inStock && !inCart}
      >
        <Text style={styles.cartBtnText}>
          {inCart ? t("product.inCart") : t("product.addToCart")}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  discountBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: COLORS.discountYellow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    zIndex: 1,
  },
  discountText: {
    fontSize: 12,
    fontWeight: "bold",
    color: COLORS.textMain,
  },
  // Бейдж NEW — всегда в ПРАВОМ верхнем углу (parity с вебом: web/components/
  // ProductCard.tsx — `absolute top-4 right-4 bg-green-500 text-white`).
  // Если одновременно показывается и DISCOUNT (редкий case в будущем) —
  // NEW сдвигается ниже на ~30px (top: 44).
  newBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "#22C55E",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 1,
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: BRAND.white,
    letterSpacing: 0.5,
  },
  image: {
    width: "100%",
    height: 120,
    resizeMode: "contain",
    marginBottom: 8,
  },
  imagePlaceholderWrap: {
    // position: relative + явная высота — надёжная база для absoluteFillObject
    // плейсхолдера. Без relative на Android иногда отрисовывается белый фон.
    position: "relative",
    width: "100%",
    height: 120,
    minHeight: 120,
    marginBottom: 8,
  },
  name: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.textMain,
    height: 40,
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 8,
    flexWrap: "wrap",
    gap: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.textMain,
  },
  oldPrice: {
    fontSize: 12,
    color: COLORS.textOldPrice,
    textDecorationLine: "line-through",
    marginBottom: 2,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  stockText: {
    fontSize: 12,
  },
  heartBtn: {
    backgroundColor: COLORS.heartIdleBg,
    padding: 6,
    borderRadius: 8,
  },
  cartBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
  },
  cartBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
});
