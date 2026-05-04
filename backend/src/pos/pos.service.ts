import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';
import { CompletePosDto } from './dto/complete-pos.dto';

// Статусы, при которых разрешена выдача
const ALLOWED_PICKUP_STATUSES = ['shipped', 'ready_for_pickup', 'new', 'processing'];

// Включаемые данные заказа при поиске
const POS_ORDER_INCLUDE = {
    user: {
        select: { firstName: true, lastName: true, phone: true },
    },
    items: {
        include: {
            product: {
                select: { id: true, name: true, sku: true, price: true, imageUrl: true },
            },
        },
    },
    payments: {
        select: { paymentMethod: true, amount: true, status: true },
    },
} as const;

@Injectable()
export class PosService {
    constructor(private readonly prisma: PrismaService) { }

    /**
     * Поиск заказа по коду выдачи.
     * Возвращает состав заказа, суммы и НДС.
     */
    async lookupByCode(code: string) {
        const order = await this.prisma.order.findFirst({
            where: { pickupCode: code },
            include: POS_ORDER_INCLUDE,
        });

        if (!order) {
            throw new NotFoundException(`Заказ с кодом «${code}» не найден`);
        }

        if (order.status === 'delivered') {
            throw new BadRequestException('Этот заказ уже был выдан ранее');
        }

        if (order.status === 'cancelled') {
            throw new BadRequestException('Этот заказ отменён и не может быть выдан');
        }

        if (!ALLOWED_PICKUP_STATUSES.includes(order.status ?? '')) {
            throw new BadRequestException(
                `Заказ не готов к выдаче. Текущий статус: «${order.status}»`,
            );
        }

        // Рассчитываем НДС (20%)
        const subtotal = Number(order.totalAmount);
        const vatRate = 0.20;
        const vatAmount = +(subtotal * vatRate / (1 + vatRate)).toFixed(2); // НДС включён в цену
        const isPaidOnline = order.payments.some((p) => p.status === 'paid' || p.status === 'success');

        return {
            id: order.id,
            pickupCode: order.pickupCode,
            status: order.status,
            deliveryType: order.deliveryType,
            customer: order.user,
            items: order.items.map((item) => ({
                id: item.id,
                productId: item.productId,
                name: item.product.name,
                sku: item.product.sku,
                imageUrl: item.product.imageUrl,
                quantity: item.quantity,
                priceAtMoment: Number(item.priceAtMoment),
                lineTotal: +(Number(item.priceAtMoment) * item.quantity).toFixed(2),
            })),
            pricing: {
                subtotal: +subtotal.toFixed(2),
                vat20: vatAmount,
                total: +subtotal.toFixed(2), // total уже включает НДС
            },
            isPaidOnline,
        };
    }

    /**
     * Выдача заказа: смена статуса + фиксация оплаты при получении.
     */
    async completeOrder(dto: CompletePosDto) {
        const order = await this.prisma.order.findFirst({
            where: { pickupCode: dto.pickupCode },
            include: { payments: true },
        });

        if (!order) {
            throw new NotFoundException(`Заказ с кодом «${dto.pickupCode}» не найден`);
        }

        // Строгая проверка: выдавать можно только заказы в статусе «Готов к выдаче» (shipped) или «ready_for_pickup».
        // Блокируем всё остальное (new / processing / delivered / cancelled и любые неизвестные статусы),
        // чтобы кассир не мог выдать только что созданный или уже выданный/отменённый заказ.
        if (order.status !== 'shipped' && order.status !== 'ready_for_pickup') {
            throw new BadRequestException(
                'Заказ еще не готов к выдаче. Текущий статус: ' + order.status,
            );
        }

        const isAlreadyPaid = order.payments && order.payments.some(p => p.status === 'success' || p.status === 'paid');

        if (isAlreadyPaid) {
            // СЦЕНАРИЙ А: Заказ УЖЕ оплачен онлайн
            if (dto.paymentMethod) {
                throw new BadRequestException('Заказ уже оплачен онлайн. Выдача возможна только без указания метода оплаты.');
            }

            // Обновляем только статус (никаких новых платежей!)
            return this.prisma.order.update({
                where: { id: order.id },
                data: { status: 'delivered' },
                include: { payments: true }
            });

        } else {
            // СЦЕНАРИЙ Б: Заказ НЕ оплачен
            if (!dto.paymentMethod) {
                throw new BadRequestException('Заказ не оплачен. Необходимо выбрать способ оплаты при выдаче.');
            }

            // Обновляем статус, сохраняем метод и СОЗДАЕМ платеж
            return this.prisma.order.update({
                where: { id: order.id },
                data: {
                    status: 'delivered',
                    paymentOnDelivery: dto.paymentMethod,
                    payments: {
                        create: {
                            amount: order.totalAmount,
                            status: 'paid',
                            transactionUuid: randomUUID(),
                            paymentDate: new Date(),
                            paymentMethod: dto.paymentMethod
                        }
                    }
                },
                include: { payments: true }
            });
        }
    }
}
