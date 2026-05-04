// ─── Избранное (mobile, parity с web Favorites.tsx) ──────────────────────────
//
// Структура 1:1 с веб-страницей `/favorites`:
//   - breadcrumbs "Главная / Избранное"
//   - заголовок h1
//   - 2-колоночная сетка ProductCard'ов (на вебе на мобилке тоже 2 колонки)
//   - empty-state: иконка-сердце ggg-purple + заголовок + сабтайтл + CTA
//
// Источник данных:
//   1) `useFavoritesStore.items` (Zustand + persist) — мгновенный рендер из
//      AsyncStorage при холодном старте.
//   2) `useQueries(...products/{id})` — для каждого избранного товара тянем
//      свежие данные (актуальный stockQuantity, цены, фото). Это та же логика,
//      что на вебе (см. `apps/web/client/pages/Favorites.tsx`).
//   3) Pull-to-refresh (`RefreshControl`) — пользователь сам тянет список
//      вниз, мы вызываем `getMyFavoritesApi` и ЖЁСТКО заменяем локальный
//      стейт серверным. Раньше тут стоял `useFocusEffect`, но он создавал
//      гонку с оптимистичными `toggleFavorite`: пользователь снимает сердце,
//      Zustand сразу убирает товар из списка, а параллельно на focus уже
//      ушёл GET /favorites — он возвращался ПОСЛЕ POST /favorites/toggle и
//      «возвращал» товар обратно. Поэтому fetch теперь только по явному
//      жесту пользователя.
//
// Корневой бывший баг: Prisma сериализует Decimal как строку. До фикса в
// `shared/api/favorites.api.ts::toFavoriteItem` цены лежали в сторе строками,
// и расчёт скидки/форматирование на карточке тихо ломались. Подробности —
// в шапке `favorites.api.ts`. Здесь экран лишь корректно использует уже
// нормализованные данные.

import React, { useCallback, useState } from "react";
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQueries } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import ProductCard from "@/components/ProductCard";
import { usePalette } from "@/shared/store/theme.store";
import {
  getMyFavoritesApi,
  toFavoriteItem,
} from "@/shared/api/favorites.api";
import { getProductById } from "@/shared/api/products.api";
import { useAuthStore } from "@/shared/store/auth.store";
import {
  useFavoritesStore,
  type FavoriteItem,
} from "@/shared/store/favorites.store";
import { BRAND } from "@/shared/theme/colors";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import type { Product } from "@/shared/types/product.types";

const COLORS = {
  bgMain: BRAND.bgScreen,
  textMain: BRAND.gray600,
  textSub: BRAND.gray400,
  textMuted: BRAND.gray300,
  primary: BRAND.blue,
  purple: BRAND.purple,
  navInactive: BRAND.gray300,
  navActive: BRAND.blue,
  borderGray: BRAND.gray100,
};

/**
 * Адаптер: превращаем минимальную локальную модель `FavoriteItem` в полный
 * `Product`, который ожидает универсальный `ProductCard`.
 *
 * Ключевые моменты:
 *  - Все ID, имена и числа гарантированно нормализованы стором (см.
 *    `sanitizeFavoriteItem` в `favorites.store.ts`). Здесь дополнительная
 *    защита НЕ нужна, но мы ставим адекватные дефолты для ОТСУТСТВУЮЩИХ полей
 *    `Product` (sku, isActive), чтобы карточка не упала при случайных проверках
 *    наподобие `product.sku.toUpperCase()` в будущем коде.
 *  - `freshStock` — если запрос `/products/:id` уже отдал свежий
 *    `stockQuantity`, используем его (как на вебе).
 */
function favToProduct(f: FavoriteItem, freshStock: number | null): Product {
  return {
    id: f.id,
    name: f.name,
    price: f.price,
    oldPrice: f.oldPrice ?? null,
    discountPercent: f.discountPercent ?? null,
    sku: "",
    description: null,
    imageUrl: f.imageUrl ?? null,
    images: f.images,
    isActive: true,
    stockQuantity: freshStock ?? f.stockQuantity,
  };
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

export default function FavoritesScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const swipeHandlers = useSwipeNavigation("/favorites");

  const items = useFavoritesStore((s) => s.items);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isEmpty = items.length === 0;

  // ── Pull-to-refresh ───────────────────────────────────────────────────────
  // Заменяет прежний useFocusEffect (создавал race condition с оптимистичным
  // toggleFavorite — см. шапку файла). Теперь обновление только по жесту.
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    if (!accessToken) {
      setRefreshing(false);
      return;
    }
    setRefreshing(true);
    try {
      const products = await getMyFavoritesApi();
      const mapped = products.map(toFavoriteItem);
      useFavoritesStore.setState({ items: mapped });
      console.log(
        `[FAV PULL-REFRESH] replaced local state with ${mapped.length} server item(s):`,
        mapped.map((m) => m.id),
      );
    } catch (err) {
      console.error("[FAV PULL-REFRESH ERROR]:", err);
    } finally {
      setRefreshing(false);
    }
  }, [accessToken]);

  // ── Свежие данные по каждому товару (parity с web) ─────────────────────────
  const productQueries = useQueries({
    queries: items.map((p) => ({
      queryKey: ["product", p.id] as const,
      queryFn: () => getProductById(p.id),
      staleTime: 60 * 1000,
    })),
  });
  const freshStockById = new Map<number, number>();
  productQueries.forEach((q, i) => {
    const target = items[i];
    if (q.data && target) {
      freshStockById.set(target.id, q.data.stockQuantity);
    }
  });

  // 2 колонки: 16 (left) + gap 8 + 16 (right) = 40px горизонтальных отступов.
  const cardWidth = (width - 40) / 2;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <View style={{ flex: 1 }} {...swipeHandlers}>
        {/* Хедер: breadcrumbs + h1 — структура 1:1 с web Favorites.tsx */}
        <View style={styles.header}>
          <View style={styles.breadcrumbsRow}>
            <TouchableOpacity onPress={() => router.push("/home")}>
              <Text style={styles.breadcrumbLink}>Главная</Text>
            </TouchableOpacity>
            <Text style={styles.breadcrumbDivider}> / </Text>
            <Text style={styles.breadcrumbCurrent}>Избранное</Text>
          </View>
          <Text style={styles.headerTitle}>Избранное</Text>
        </View>

        <ScrollView
          style={styles.container}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            isEmpty ? styles.emptyScroll : styles.gridScroll
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
        >
          {isEmpty ? (
            // Empty state 1:1 с web: большая иконка-сердце ggg-purple,
            // заголовок, подсказка, CTA "Перейти в каталог" в ggg-blue.
            <View style={styles.emptyStateContainer}>
              <View style={styles.emptyHeartWrap}>
                <Ionicons
                  name="heart-outline"
                  size={120}
                  color={COLORS.purple}
                />
              </View>
              <Text style={styles.emptyStateTitle}>
                У вас пока нет избранных товаров
              </Text>
              <Text style={styles.emptyStateSub}>
                Добавьте товары из каталога, чтобы быстрее их находить
              </Text>
              <TouchableOpacity
                style={styles.goToCatalogBtn}
                onPress={() => router.push("/catalog")}
                activeOpacity={0.85}
              >
                <Text style={styles.goToCatalogBtnText}>Перейти в каталог</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {items.map((fav) => {
                const fresh = freshStockById.get(fav.id) ?? null;
                return (
                  <ProductCard
                    key={fav.id}
                    product={favToProduct(fav, fresh)}
                    cardWidth={cardWidth}
                    style={styles.gridCard}
                  />
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>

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
        <TabBarItem iconName="heart" label={t("header.favorites")} isActive />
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
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    backgroundColor: COLORS.bgMain,
  },
  breadcrumbsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  breadcrumbLink: { fontSize: 13, color: COLORS.textMuted },
  breadcrumbDivider: { fontSize: 13, color: COLORS.textMuted },
  breadcrumbCurrent: { fontSize: 13, color: COLORS.textSub },
  headerTitle: {
    fontSize: 24,
    fontWeight: "400",
    color: COLORS.textMain,
  },

  container: { flex: 1 },
  emptyScroll: { flexGrow: 1 },
  gridScroll: { paddingBottom: 24 },

  emptyStateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 40,
    gap: 16,
  },
  emptyHeartWrap: { marginBottom: 8 },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "400",
    color: COLORS.textMain,
    textAlign: "center",
  },
  emptyStateSub: {
    fontSize: 15,
    color: COLORS.textSub,
    textAlign: "center",
    marginBottom: 8,
  },
  goToCatalogBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    minWidth: 220,
    alignItems: "center",
  },
  goToCatalogBtnText: { color: "#fff", fontSize: 15, fontWeight: "500" },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 8,
  },
  gridCard: { marginBottom: 8 },

  tabBar: {
    flexDirection: "row",
    height: 80,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderGray,
    paddingBottom: Platform.OS === "ios" ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: BRAND.white,
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navLabel: { fontSize: 10, color: COLORS.navInactive, marginTop: 4 },
  navLabelActive: { color: COLORS.navActive, fontWeight: "600" },
});
