// ─── CartTabItem ──────────────────────────────────────────────────────────────
//
// Универсальный таб-айтем для нижней навигации, который ВСЕГДА показывает
// «корзинную» иконку и АВТОМАТИЧЕСКИ подписан на `useCartStore`. На иконке
// отрисовывает красный бейдж с количеством товаров (totalItems = сумма
// quantity по всем позициям, как на сайте — см. `MobileTabBar.tsx`).
//
// Зачем отдельный компонент: каждый экран мобилки рендерит свой инлайн-
// TabBarItem (исторически, чтобы не дёргать общий компонент при разных
// активных вкладках). У них одинаковая стилизация (navItem / navLabel /
// navLabelActive) и фирменные цвета `BRAND.blue / BRAND.gray300`. Этот
// файл — единственное место, где нужна реактивная подписка на корзину,
// поэтому остальные TabBarItem остались как были, а cart-таб теперь живёт
// здесь.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useCartStore } from "@/shared/store/cart.store";
import { BRAND } from "@/shared/theme/colors";

interface Props {
  isActive?: boolean;
  onPress?: () => void;
  /** Лейбл под иконкой. По дефолту — «Корзина» (ru). */
  label?: string;
}

const COLORS = {
  active: BRAND.blue,
  inactive: BRAND.gray300,
  badgeBg: BRAND.blue,
  badgeFg: "#FFFFFF",
};

export default function CartTabItem({
  isActive = false,
  onPress,
  label = "Корзина",
}: Props) {
  // Сумма quantity по всем позициям. На вебе badge тоже показывает totalItems,
  // а не количество уникальных позиций — см. `MobileTabBar.tsx::cartTotal`.
  const totalItems = useCartStore((s) =>
    s.items.reduce((acc, i) => acc + i.quantity, 0),
  );

  // Cap «99+» — чтобы цифра не вылезала из кружочка при больших значениях.
  const badgeText = totalItems > 99 ? "99+" : String(totalItems);

  return (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
      <View style={styles.iconWrap}>
        <Ionicons
          name={isActive ? "cart" : "cart-outline"}
          size={24}
          color={isActive ? COLORS.active : COLORS.inactive}
        />
        {totalItems > 0 ? (
          <View style={styles.badge}>
            <Text
              style={styles.badgeText}
              numberOfLines={1}
              allowFontScaling={false}
            >
              {badgeText}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  iconWrap: {
    // relative-контейнер для абсолютно позиционированного бейджа
    position: "relative",
  },
  navLabel: {
    fontSize: 10,
    color: COLORS.inactive,
    marginTop: 4,
  },
  navLabelActive: { color: COLORS.active, fontWeight: "600" },
  badge: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: COLORS.badgeBg,
    alignItems: "center",
    justifyContent: "center",
    // На Android тонкая белая обводка для контраста с белым tabBar
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  badgeText: {
    color: COLORS.badgeFg,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
});
