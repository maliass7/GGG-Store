// ─── Утилита перевода статуса заказа ──────────────────────────────────────
// Использовать вместо ручного switch'а в компонентах. Поддерживает любые
// строковые значения (на случай, если бэкенд пришлёт что-то новое — вернём
// исходную строку, а не сломаемся).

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
