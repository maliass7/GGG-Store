import { IsIn, IsString } from 'class-validator';

// Бизнес-смысл статусов:
//   new              — заказ создан
//   processing       — в обработке (комплектуется)
//   shipped          — для курьера: в пути; для самовывоза НЕ используется
//   ready_for_pickup — для самовывоза: ожидает в пункте выдачи (для COURIER запрещён, см. OrdersService.updateStatus)
//   delivered        — вручён клиенту
//   cancelled        — отменён
export const ORDER_STATUSES = [
    'new',
    'processing',
    'shipped',
    'ready_for_pickup',
    'delivered',
    'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export class UpdateOrderStatusDto {
    @IsString()
    @IsIn(ORDER_STATUSES as unknown as string[], {
        message:
            'Допустимые статусы: new, processing, shipped, ready_for_pickup, delivered, cancelled',
    })
    status: OrderStatus;
}
