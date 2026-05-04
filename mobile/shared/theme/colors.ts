// ─── Фирменная палитра GGG ────────────────────────────────────────────────────
//
// Источник истины — `apps/web/tailwind.config.ts`. Если там что-то меняется —
// синхронизируйте здесь. Цель: мобильный клиент никогда не рисует случайные
// оттенки; все экраны ссылаются на эти константы.

export const BRAND = {
  // Основные
  purple: "#750DC5",
  purpleDark: "#59006F",
  purpleLight: "#260DC1",
  blue: "#091D9E",
  blueLight: "#0081FE",

  // Цвета-доп.акценты
  red: "#DC2626", // для скидочных "минусов" и ошибок (tailwind red-600)
  discountYellow: "#FACC15", // tailwind yellow-400 — фон бейджа -N%

  // Градация серого (ggg-gray 50..600)
  gray50: "#F6F6F6",
  gray100: "#DEDEDE",
  gray200: "#C1C1C1",
  gray300: "#ABABAB",
  gray400: "#595959",
  gray500: "#454545",
  gray600: "#0C0C0C",

  // Нейтральные
  white: "#FFFFFF",
  black: "#000000",
  bgScreen: "#F8F8F8",

  // Плейсхолдер (из placeholder.svg: #EAEAEA / #C9C9C9)
  placeholderBg: "#EAEAEA",
  placeholderStroke: "#C9C9C9",
} as const;

// Палитра бейджей статусов заказов — 1:1 с web `BADGE_CLASSES` (Purchases.tsx).
// bg/fg соответствуют tailwind *-100 / *-800.
export const ORDER_STATUS_BADGE = {
  new: { bg: "#F3F4F6", fg: "#1F2937" }, // gray-100/800
  processing: { bg: "#FEF3C7", fg: "#92400E" }, // amber-100/800
  shipped: { bg: "#FEF3C7", fg: "#92400E" }, // amber (как на вебе)
  ready_for_pickup: { bg: "#DBEAFE", fg: "#1E40AF" }, // blue-100/800
  delivered: { bg: "#DCFCE7", fg: "#166534" }, // green-100/800
  cancelled: { bg: "#FEE2E2", fg: "#991B1B" }, // red-100/800
} as const;

export type OrderStatusKey = keyof typeof ORDER_STATUS_BADGE;

export function getOrderStatusBadge(status: string) {
  return (
    ORDER_STATUS_BADGE[status as OrderStatusKey] ?? ORDER_STATUS_BADGE.new
  );
}
