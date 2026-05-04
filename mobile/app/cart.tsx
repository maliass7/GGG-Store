// ─── Корзина ──────────────────────────────────────────────────────────────────
//
// Источник данных — реактивный Zustand-стор shared/store/cart.store
// (с persist в AsyncStorage). Никаких локальных копий cart нет —
// useCartStore сам перерисовывает экран при изменении.
//
// Кнопка "Оформить заказ" ведёт на /checkout, где находится форма с
// адресом/способом доставки/оплаты и реальный вызов POST /orders/checkout.

import React from "react";
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import { useAuthStore } from "@/shared/store/auth.store";
import { usePalette } from "@/shared/store/theme.store";
import { useCartStore } from "@/shared/store/cart.store";
import { useFavoritesStore } from "@/shared/store/favorites.store";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import { BRAND } from "@/shared/theme/colors";
import type { CartItem } from "@/shared/types/cart.types";

// Фирменная палитра GGG — все цвета синхронизированы с web tailwind.config.
const COLORS = {
  bgMain: BRAND.bgScreen,
  bgCard: BRAND.white,
  primary: BRAND.blue, // ggg-blue #091D9E
  textMain: BRAND.gray600,
  textSub: BRAND.gray300,
  textOldPrice: BRAND.gray300,
  border: "#E0E0E0",
  borderPurple: BRAND.purple,
  navInactive: BRAND.gray300,
  navActive: BRAND.blue,
  heartActive: BRAND.purple, // как на вебе — ggg-purple
};

// ─── Кнопка "в избранное" для строки корзины ────────────────────────────────
const CartFavButton = ({ item }: { item: CartItem }) => {
  const isFav = useFavoritesStore((s) =>
    s.items.some((i) => i.id === item.productId),
  );
  const toggle = useFavoritesStore((s) => s.toggleFavorite);

  return (
    <TouchableOpacity
      style={styles.iconButton}
      onPress={() =>
        toggle({
          id: item.productId,
          name: item.name,
          price: item.price,
          oldPrice: item.oldPrice ?? null,
          imageUrl: item.imageUrl ?? null,
          stockQuantity: item.stockQuantity,
        })
      }
    >
      <Ionicons
        name={isFav ? "heart" : "heart-outline"}
        size={24}
        color={isFav ? COLORS.heartActive : COLORS.textMain}
      />
    </TouchableOpacity>
  );
};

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

export default function CartScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const swipeHandlers = useSwipeNavigation("/cart");

  // Реактивная подписка — экран обновится сразу при любых изменениях стора.
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const deleteItem = useCartStore((s) => s.deleteItem);
  const totalPrice = useCartStore((s) => s.totalPrice());

  const totalOldPrice = items.reduce(
    (sum, item) => sum + (item.oldPrice ?? item.price) * item.quantity,
    0,
  );

  const totalOldPriceForRoute =
    totalOldPrice > totalPrice ? totalOldPrice : totalPrice;

  const handleCheckout = () => {
    if (items.length === 0) return;

    // Auth-guard: оформление заказа требует логина.
    // Гость может собирать корзину, но при попытке checkout — переводим на /login.
    const isAuthenticated = Boolean(useAuthStore.getState().accessToken);
    if (!isAuthenticated) {
      Alert.alert(
        "Требуется вход",
        "Для оформления заказа необходимо войти в аккаунт.",
        [
          { text: "Отмена", style: "cancel" },
          { text: "Войти", onPress: () => router.push("/login") },
        ],
      );
      return;
    }

    router.push({
      pathname: "/checkout",
      params: {
        totalPrice: String(totalPrice),
        totalOldPrice: String(totalOldPriceForRoute),
      },
    });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <View style={{ flex: 1 }} {...swipeHandlers}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: palette.bgScreen }]}>
          <Text style={[styles.breadcrumbs, { color: palette.textSub }]}>
            {t("cart.breadcrumbHome")} / {t("cart.breadcrumbCart")}
          </Text>
          <TouchableOpacity
            style={styles.titleRow}
            onPress={() => router.back()}
          >
            <Ionicons
              name="chevron-back"
              size={28}
              color={palette.textMain}
            />
            <Text style={[styles.title, { color: palette.textMain }]}>
              {t("cart.title")}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.container}
          showsVerticalScrollIndicator={false}
        >
          {items.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons
                name="cart-outline"
                size={96}
                color={palette.textSub}
              />
              <Text style={[styles.emptyTitle, { color: palette.textMain }]}>
                {t("cart.empty")}
              </Text>
              <Text style={[styles.emptySubtitle, { color: palette.textSub }]}>
                {t("cart.emptyHint")}
              </Text>
              <TouchableOpacity
                style={styles.goToCatalogBtn}
                onPress={() => router.push("/catalog")}
              >
                <Text style={styles.goToCatalogBtnText}>
                  {t("cart.goToCatalog")}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {items.map((item) => {
                const lineTotal = item.price * item.quantity;
                const lineOldTotal = item.oldPrice
                  ? item.oldPrice * item.quantity
                  : null;
                return (
                  <TouchableOpacity
                    key={item.productId}
                    style={[
                      styles.cartItem,
                      { backgroundColor: palette.bgScreen, borderColor: palette.border },
                    ]}
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push(`/product/${item.productId}` as any)
                    }
                  >
                    <View style={styles.itemTopRow}>
                      <View style={styles.imageContainer}>
                        {item.imageUrl ? (
                          <Image
                            source={{ uri: item.imageUrl }}
                            style={styles.itemImage}
                          />
                        ) : (
                          <View
                            style={[
                              styles.itemImage,
                              styles.imagePlaceholder,
                            ]}
                          >
                            <Ionicons
                              name="image-outline"
                              size={28}
                              color="#cfcfcf"
                            />
                          </View>
                        )}
                      </View>

                      <View style={styles.itemInfo}>
                        <Text style={[styles.itemName, { color: palette.textMain }]} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <View style={styles.priceRow}>
                          <Text style={[styles.itemPrice, { color: palette.textMain }]}>
                            {lineTotal.toLocaleString("ru-RU")} ₽
                          </Text>
                          {lineOldTotal && lineOldTotal > lineTotal ? (
                            <Text style={[styles.itemOldPrice, { color: palette.textSubtle }]}>
                              {lineOldTotal.toLocaleString("ru-RU")} ₽
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    {/* Управление: избранное, удалить, +/− */}
                    <View style={styles.itemActionsRow}>
                      <View style={styles.iconButtonsGroup}>
                        <CartFavButton item={item} />
                        <TouchableOpacity
                          style={[styles.iconButton, { backgroundColor: palette.bgCard }]}
                          onPress={() => deleteItem(item.productId)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={24}
                            color={palette.textMain}
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.quantityController}>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() =>
                            updateQuantity(
                              item.productId,
                              item.quantity - 1,
                            )
                          }
                        >
                          <Ionicons
                            name="remove"
                            size={20}
                            color={COLORS.borderPurple}
                          />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() =>
                            updateQuantity(
                              item.productId,
                              item.quantity + 1,
                            )
                          }
                          disabled={item.quantity >= item.stockQuantity}
                        >
                          <Ionicons
                            name="add"
                            size={20}
                            color={
                              item.quantity >= item.stockQuantity
                                ? "#cccccc"
                                : COLORS.borderPurple
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* Итого */}
              <View style={styles.summaryContainer}>
                <Text style={[styles.summaryTitle, { color: palette.textMain }]}>
                  {t("cart.summary")}:
                </Text>
                <View style={styles.summaryPrices}>
                  <Text style={[styles.totalPrice, { color: palette.textMain }]}>
                    {totalPrice.toLocaleString("ru-RU")} ₽
                  </Text>
                  {totalOldPrice > totalPrice ? (
                    <Text style={[styles.totalOldPrice, { color: palette.textSubtle }]}>
                      {totalOldPrice.toLocaleString("ru-RU")} ₽
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  style={styles.checkoutButton}
                  onPress={handleCheckout}
                >
                  <Text style={styles.checkoutButtonText}>
                    {t("cart.checkout")}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>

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
        <CartTabItem isActive />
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
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: COLORS.bgMain,
  },
  breadcrumbs: {
    fontSize: 12,
    color: COLORS.textSub,
    marginLeft: 32,
    marginBottom: 8,
  },
  titleRow: { flexDirection: "row", alignItems: "center" },
  title: {
    fontSize: 24,
    fontWeight: "500",
    color: COLORS.textMain,
    marginLeft: 4,
  },
  container: { flex: 1 },

  // Empty state
  emptyContainer: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.textMain,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSub,
    marginBottom: 24,
  },
  goToCatalogBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8,
  },
  goToCatalogBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },

  // Cart item
  cartItem: {
    backgroundColor: COLORS.bgMain,
    padding: 16,
    borderBottomWidth: 1,
    borderColor: "#e8e8e8",
  },
  itemTopRow: { flexDirection: "row", marginBottom: 16 },
  imageContainer: {
    width: 80,
    height: 100,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: "#f0f0f0",
  },
  itemImage: { width: "100%", height: "100%", resizeMode: "contain" },
  imagePlaceholder: {
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
  },
  itemInfo: { flex: 1, marginLeft: 16 },
  itemName: {
    fontSize: 14,
    color: COLORS.textMain,
    marginBottom: 8,
    lineHeight: 20,
  },
  priceRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  itemPrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textMain,
    marginRight: 8,
  },
  itemOldPrice: {
    fontSize: 12,
    color: COLORS.textOldPrice,
    textDecorationLine: "line-through",
  },
  itemActionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingLeft: 96,
  },
  iconButtonsGroup: { flexDirection: "row", gap: 16 },
  iconButton: {
    backgroundColor: "#f0f0f0",
    padding: 8,
    borderRadius: 8,
  },
  quantityController: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderPurple,
    borderRadius: 8,
    height: 36,
    backgroundColor: "#fff",
  },
  qtyBtn: {
    paddingHorizontal: 12,
    height: "100%",
    justifyContent: "center",
  },
  qtyText: {
    fontSize: 16,
    fontWeight: "500",
    width: 24,
    textAlign: "center",
  },

  // Summary
  summaryContainer: {
    padding: 24,
    alignItems: "center",
    marginTop: 16,
  },
  summaryTitle: {
    fontSize: 18,
    color: COLORS.textMain,
    marginBottom: 8,
  },
  summaryPrices: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 20,
    gap: 12,
  },
  totalPrice: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.textMain,
  },
  totalOldPrice: {
    fontSize: 14,
    color: COLORS.textOldPrice,
    textDecorationLine: "line-through",
  },
  checkoutButton: {
    backgroundColor: COLORS.primary,
    width: "100%",
    height: 56,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  checkoutButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },

  // Tab bar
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
