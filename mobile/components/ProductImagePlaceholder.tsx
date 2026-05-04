// ─── Заглушка фото товара ─────────────────────────────────────────────────────
//
// Визуально воспроизводит web `public/placeholder.svg` — серый квадрат
// (#EAEAEA), в центре иконка "нет фото" в более тёмном сером (#C9C9C9).
//
// ПОЧЕМУ НЕ react-native-svg c исходным SVG: на Android (особенно эмулятор и
// HMR) большой SVG с градиентами/clipPath из placeholder.svg периодически
// "схлопывается" в 0×0 — пользователь видит просто белое поле. View +
// Ionicons рендерится во всех случаях, не зависит от пропов в процентах,
// и даёт ровно тот же визуальный смысл.
//
// Дополнительно используется absoluteFillObject — даже если родитель не
// успел измерить ширину/высоту в момент первой компоновки, заглушка займёт
// всё доступное пространство; родителю достаточно иметь любую заданную
// высоту/ширину (включая `flex: 1`).

import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { BRAND } from "@/shared/theme/colors";

interface Props {
  style?: StyleProp<ViewStyle>;
  /** Радиус углов. По умолчанию 8 — как rounded-lg на вебе. */
  borderRadius?: number;
  /** Размер центральной иконки. По умолчанию 36. */
  iconSize?: number;
}

export default function ProductImagePlaceholder({
  style,
  borderRadius = 8,
  iconSize = 36,
}: Props) {
  return (
    <View
      style={[
        styles.wrap,
        { borderRadius },
        style,
      ]}
    >
      <Ionicons
        name="image-outline"
        size={iconSize}
        color={BRAND.placeholderStroke}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    // absoluteFillObject + width/height 100% — двойная страховка: если родитель
    // имеет position: relative с известными размерами, заглушка заполнит его
    // целиком; если родитель — обычный flex-контейнер, тоже сработает за счёт
    // width/height "100%".
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    backgroundColor: BRAND.placeholderBg,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
