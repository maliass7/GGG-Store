// ─── Типы статусов и доставки заказов ─────────────────────────────────────
// Зеркало apps/web/client/shared/types/orders.types.ts.
// Источник истины — backend (apps/backend/src/orders/dto/update-order-status.dto.ts).

export const ORDER_STATUSES = [
    'new',
    'processing',
    'shipped',
    'ready_for_pickup',
    'delivered',
    'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const DELIVERY_TYPES = ['courier', 'pickup', 'post'] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];
