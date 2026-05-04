import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { BuyNowDto } from './dto/buy-now.dto';
import { CheckoutDto } from './dto/checkout.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { VerifyPickupDto } from './dto/verify-pickup.dto';
import { HandoverDto } from './dto/handover.dto';

// Генерация случайного кода выдачи: 10 символов (A-Z, 0-9)
function generatePickupCode(length = 10): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

const ORDER_INCLUDE = {
    items: {
        include: {
            product: {
                select: {
                    id: true,
                    name: true,
                    price: true,
                    oldPrice: true,
                    sku: true,
                    imageUrl: true,
                    stockQuantity: true,
                    isActive: true,
                },
            },
        },
    },
    payments: true,
} as const;

// Расширенный include для админки
const ADMIN_ORDER_INCLUDE = {
    user: {
        select: {
            firstName: true,
            lastName: true,
            email: true,   // для модалки "Детали заказа"
            phone: true,   // для модалки "Детали заказа"
        },
    },
    payments: {
        select: { paymentMethod: true },
    },
    items: {
        include: {
            product: {
                select: { id: true, name: true, price: true, sku: true },
            },
        },
    },
} as const;

@Injectable()
export class OrdersService {
    constructor(private readonly prisma: PrismaService) { }

    // Получить все заказы пользователя (кроме корзины)
    async getMyOrders(userId: number) {
        return this.prisma.order.findMany({
            where: { userId, status: { not: 'cart' } },
            include: ORDER_INCLUDE,
            orderBy: { createdAt: 'desc' },
        });
    }

    // Получить один заказ (с проверкой принадлежности)
    async getOrder(userId: number, orderId: number) {
        const order = await this.prisma.order.findFirst({
            where: { id: orderId, userId },
            include: ORDER_INCLUDE,
        });

        if (!order) {
            throw new NotFoundException(`Заказ #${orderId} не найден`);
        }

        return order;
    }

    // Все заказы для админки (с поиском, фильтром по статусу и сортировкой)
    async getAllOrders(search?: string, status?: string, sortBy: string = 'createdAt', sortOrder: 'asc' | 'desc' = 'desc') {
        const where: any = { status: { not: 'cart' } };

        if (status && status !== 'Все заказы') {
            where.status = status;
        }

        if (search) {
            const orderId = parseInt(search, 10);
            where.OR = [
                // Поиск по ID заказа
                ...(!isNaN(orderId) ? [{ id: orderId }] : []),
                // Поиск по имени/фамилии клиента
                { user: { firstName: { contains: search } } },
                { user: { lastName: { contains: search } } },
            ];
        }

        let orderBy: any = {};
        if (sortBy === 'id') {
            orderBy = { id: sortOrder };
        } else if (sortBy === 'totalAmount') {
            orderBy = { totalAmount: sortOrder };
        } else if (sortBy === 'customerName') {
            orderBy = [
                { user: { firstName: sortOrder } },
                { user: { lastName: sortOrder } },
            ];
        } else {
            orderBy = { createdAt: sortOrder };
        }

        return this.prisma.order.findMany({
            where,
            include: ADMIN_ORDER_INCLUDE,
            orderBy,
        });
    }

    // Один заказ для админки (без проверки on userId)
    async getAdminOrder(orderId: number) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: ADMIN_ORDER_INCLUDE,
        });
        if (!order) {
            throw new NotFoundException(`Заказ #${orderId} не найден`);
        }
        return order;
    }

    // Изменение статуса заказа (с возвратом на склад при отмене)
    async updateStatus(orderId: number, dto: UpdateOrderStatusDto) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: { items: true },
        });

        if (!order) {
            throw new NotFoundException(`Заказ #${orderId} не найден`);
        }

        // Бизнес-правило: 'ready_for_pickup' имеет смысл только для самовывоза.
        // Для курьерской доставки финальные статусы: shipped → delivered.
        if (dto.status === 'ready_for_pickup' && order.deliveryType !== 'pickup') {
            throw new BadRequestException(
                'Статус "Готов к выдаче" доступен только для заказов с самовывозом',
            );
        }

        // ОТМЕНА: возвращаем товары на склад через транзакцию
        if (dto.status === 'cancelled' && order.status !== 'cancelled') {
            return this.prisma.$transaction(async (tx) => {
                for (const item of order.items) {
                    await tx.product.update({
                        where: { id: item.productId },
                        data: { stockQuantity: { increment: item.quantity } },
                    });
                }

                return tx.order.update({
                    where: { id: orderId },
                    data: { status: 'cancelled' },
                    include: ADMIN_ORDER_INCLUDE,
                });
            });
        }

        // Обычная смена статуса (не отмена)
        return this.prisma.order.update({
            where: { id: orderId },
            data: { status: dto.status },
            include: ADMIN_ORDER_INCLUDE,
        });
    }

    // Получить код выдачи (для покупателя)
    async getPickupCode(userId: number, orderId: number) {
        const order = await this.prisma.order.findFirst({
            where: { id: orderId, userId },
            select: { status: true, pickupCode: true },
        });

        if (!order) {
            throw new NotFoundException(`Заказ #${orderId} не найден`);
        }

        // Код выдачи доступен только когда заказ физически ждёт клиента в ПВЗ.
        if (order.status !== 'ready_for_pickup') {
            throw new BadRequestException(
                'Код выдачи пока недоступен. Заказ должен иметь статус "ready_for_pickup"',
            );
        }

        return { pickupCode: order.pickupCode };
    }

    // Верификация кода выдачи (для сотрудника)
    async verifyPickup(dto: VerifyPickupDto) {
        const order = await this.prisma.order.findUnique({
            where: { id: dto.orderId },
            select: { id: true, pickupCode: true, status: true },
        });

        if (!order) {
            throw new NotFoundException(`Заказ #${dto.orderId} не найден`);
        }

        if (order.status !== 'ready_for_pickup') {
            throw new BadRequestException(
                'Выдавать через ПВЗ можно только заказы со статусом "ready_for_pickup"',
            );
        }

        if (order.pickupCode !== dto.code) {
            throw new BadRequestException('Неверный код выдачи');
        }

        return {
            success: true,
            message: 'Код верный, заказ выдан!',
        };
    }

    // Выдача заказа (Handover) - проверка оплаты и выдача
    async handover(orderId: number, dto: HandoverDto) {
        const order = await this.prisma.order.findUnique({
            where: { id: orderId },
            include: { payments: true },
        });

        if (!order) {
            throw new NotFoundException(`Заказ #${orderId} не найден`);
        }

        if (order.status === 'delivered' || order.status === 'cancelled') {
            throw new BadRequestException('Заказ уже выдан или отменен');
        }

        // POS-выдача допустима для пикап-заказов в статусе ready_for_pickup
        // и для курьерских в статусе shipped (если выдача через офис).
        const allowedHandoverStatuses = ['shipped', 'ready_for_pickup'];
        if (!allowedHandoverStatuses.includes(order.status ?? '')) {
            throw new BadRequestException(
                'Выдавать можно только заказы со статусом shipped или ready_for_pickup',
            );
        }

        const isAlreadyPaid = order.payments && order.payments.some(p => p.status === 'success');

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
                            status: 'success',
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

    // Купить сейчас (в обход корзины)
    async buyNow(userId: number, dto: BuyNowDto) {
        const product = await this.prisma.product.findUnique({
            where: { id: dto.productId },
        });

        if (!product || product.stockQuantity < dto.quantity) {
            throw new BadRequestException(
                'Товар недоступен или недостаточно на складе',
            );
        }

        const totalAmount = Number(product.price) * dto.quantity;
        const pickupCode = generatePickupCode();

        const order = await this.prisma.$transaction(async (tx) => {
            let deliveryDateFrom = dto.deliveryDateFrom ? new Date(dto.deliveryDateFrom) : null;
            let deliveryDateTo = dto.deliveryDateTo ? new Date(dto.deliveryDateTo) : null;
            let deliveryTimeSlot = dto.deliveryTimeSlot ?? null;

            if (dto.deliveryType === 'pickup') {
                const datePlus2 = new Date();
                datePlus2.setDate(datePlus2.getDate() + 2);
                deliveryDateFrom = datePlus2;
                deliveryDateTo = datePlus2;
                deliveryTimeSlot = null;
            }

            const onlineMethods = ['sbp', 'card', 'online'];
            const isOnlinePayment = onlineMethods.includes(dto.paymentMethod);

            const orderData: any = {
                userId,
                deliveryType: dto.deliveryType,
                deliveryAddress: dto.deliveryAddress,
                deliveryDateFrom,
                deliveryDateTo,
                deliveryTimeSlot,
                status: 'new',
                totalAmount,
                pickupCode,
                paymentOnDelivery: null,
            };

            if (isOnlinePayment) {
                orderData.payments = {
                    create: {
                        amount: totalAmount,
                        paymentMethod: dto.paymentMethod,
                        status: 'success',
                        transactionUuid: randomUUID(),
                        paymentDate: new Date(),
                    },
                };
            }

            // Создаём заказ + чек (Payment) если онлайн
            const newOrder = await tx.order.create({
                data: orderData,
            });

            // Создаём позицию заказа
            await tx.orderItem.create({
                data: {
                    orderId: newOrder.id,
                    productId: dto.productId,
                    quantity: dto.quantity,
                    priceAtMoment: product.price,
                },
            });

            // Списываем со склада
            await tx.product.update({
                where: { id: dto.productId },
                data: { stockQuantity: { decrement: dto.quantity } },
            });

            // Возвращаем заказ с items
            return tx.order.findUnique({
                where: { id: newOrder.id },
                include: { items: { include: { product: true } }, payments: true },
            });
        });

        return {
            message: 'Заказ успешно создан!',
            order,
        };
    }

    // Оформление заказа
    async checkout(userId: number, dto: CheckoutDto) {
        // 1. Находим активную корзину со всеми товарами
        const cart = await this.prisma.order.findFirst({
            where: { userId, status: 'cart' },
            include: {
                items: {
                    include: { product: true },
                },
            },
        });

        if (!cart || cart.items.length === 0) {
            throw new BadRequestException('Невозможно оформить заказ: корзина пуста.');
        }

        // 2. Атомарная транзакция: проверяем склад и списываем
        return this.prisma.$transaction(async (tx) => {
            for (const item of cart.items) {
                const freshProduct = await tx.product.findUnique({
                    where: { id: item.productId },
                    select: { id: true, name: true, stockQuantity: true },
                });

                if (!freshProduct) {
                    throw new BadRequestException(
                        `Товар в корзине больше не существует`,
                    );
                }

                if (freshProduct.stockQuantity < item.quantity) {
                    throw new BadRequestException(
                        `Товар "${freshProduct.name}" закончился на складе. ` +
                        `Запрошено: ${item.quantity} шт., доступно: ${freshProduct.stockQuantity} шт.`,
                    );
                }

                // Списываем со склада
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stockQuantity: { decrement: item.quantity } },
                });

                // Фиксируем актуальную цену в момент покупки
                await tx.orderItem.update({
                    where: { id: item.id },
                    data: { priceAtMoment: item.product.price },
                });
            }

            // 3. Превращаем корзину в реальный заказ (статус: new) + генерируем код выдачи + чек (если онлайн)
            const totalAmount = cart.items.reduce(
                (sum, item) => sum + Number(item.product.price) * item.quantity,
                0,
            );

            let deliveryDateFrom = dto.deliveryDateFrom ? new Date(dto.deliveryDateFrom) : null;
            let deliveryDateTo = dto.deliveryDateTo ? new Date(dto.deliveryDateTo) : null;
            let deliveryTimeSlot = dto.deliveryTimeSlot ?? null;

            if (dto.deliveryType === 'pickup') {
                const datePlus2 = new Date();
                datePlus2.setDate(datePlus2.getDate() + 2);
                deliveryDateFrom = datePlus2;
                deliveryDateTo = datePlus2;
                deliveryTimeSlot = null;
            }

            const onlineMethods = ['sbp', 'card', 'online'];
            const isOnlinePayment = onlineMethods.includes(dto.paymentMethod);

            const updateData: any = {
                status: 'new',
                deliveryType: dto.deliveryType,
                deliveryAddress: dto.deliveryAddress,
                deliveryDateFrom,
                deliveryDateTo,
                deliveryTimeSlot,
                pickupCode: generatePickupCode(),
                totalAmount,
                createdAt: new Date(),
                paymentOnDelivery: null,
            };

            if (isOnlinePayment) {
                updateData.payments = {
                    create: {
                        amount: totalAmount,
                        paymentMethod: dto.paymentMethod,
                        status: 'success',
                        transactionUuid: randomUUID(),
                        paymentDate: new Date(),
                    },
                };
            }

            const finalOrder = await tx.order.update({
                where: { id: cart.id },
                data: updateData,
                include: { items: { include: { product: true } }, payments: true },
            });

            return {
                message: 'Заказ успешно оформлен!',
                order: finalOrder,
            };
        });
    }
}
