// ─── Утилита перевода статуса заказа ──────────────────────────────────────
// Зеркало apps/web/client/shared/lib/orderStatus.ts.

import type { OrderStatus } from '../types/orders.types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
    new: 'Оформлен',
    processing: 'В обработке',
    shipped: 'В пути',
    ready_for_pickup: 'Готов к выдаче',
    delivered: 'Получен',
    cancelled: 'Отменён',
};

/**
 * Безопасно переводит статус заказа в человекочитаемую подпись.
 * Если статус неизвестный — возвращает его как есть.
 */
export function translateOrderStatus(status: string | null | undefined): string {
    if (!status) return '';
    return ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
}
