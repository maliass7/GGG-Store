import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
    constructor(private readonly prisma: PrismaService) { }

    // ─── Вспомогательный: вычислить массив codes полномочий юзера ────────────

    async getPermissions(userId: number): Promise<string[]> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                role: { select: { name: true } },
                responsibilities: {
                    select: { responsibility: { select: { code: true } } },
                },
            },
        });

        if (!user) return [];

        if (user.role.name === 'admin') {
            // Администратор = суперпользователь: все существующие коды
            const all = await this.prisma.responsibility.findMany({
                select: { code: true },
            });
            return all.map((r) => r.code);
        }

        // Employee: только назначенные
        return user.responsibilities.map((ur) => ur.responsibility.code);
    }

    // Получить профиль текущего пользователя
    async getMe(userId: number) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                username: true,
                firstName: true,
                lastName: true,
                publicName: true,
                phone: true,
                avatarUrl: true,
                status: true,
                createdAt: true,
                role: {
                    select: { id: true, name: true, description: true },
                },
                savedAddresses: {
                    select: {
                        id: true,
                        city: true,
                        addressText: true,
                        isDefault: true,
                    },
                },
                savedCards: {
                    select: {
                        id: true,
                        brand: true,
                        last4Digits: true,
                        cardHolder: true,
                        isDefault: true,
                    },
                },
                // Счётчик избранного — для виджета на экране Настройки
                _count: {
                    select: { favorites: true },
                },
            },
        });

        if (!user) return null;

        const permissions = await this.getPermissions(userId);
        return { ...user, permissions };
    }

    // Обновить профиль (firstName, lastName, email, password, phone, avatarUrl, publicName)
    async updateMe(userId: number, dto: UpdateProfileDto) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('Пользователь не найден');

        const updateData: any = { ...dto };

        // 1. Если меняется email — проверить на дубликаты
        if (dto.email && dto.email !== user.email) {
            const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
            if (exists) throw new ConflictException('Этот email уже занят');
        }

        // 1.1 Если меняется username — проверить на дубликаты
        if (dto.username && dto.username !== user.username) {
            const exists = await this.prisma.user.findUnique({ where: { username: dto.username } });
            if (exists) throw new ConflictException('Этот логин уже занят');
        }

        // 2. Если меняется пароль — хешировать
        if (dto.password) {
            updateData.passwordHash = await bcrypt.hash(dto.password, 10);
            delete updateData.password;
        }

        return this.prisma.user.update({
            where: { id: userId },
            data: updateData,
            select: {
                id: true,
                email: true,
                username: true,
                firstName: true,
                lastName: true,
                publicName: true,
                phone: true,
                avatarUrl: true,
                status: true,
                createdAt: true,
            },
        });
    }

    // ─── АДРЕСА ДОСТАВКИ ──────────────────────────────────────────────────────

    // Добавить адрес доставки
    async addAddress(userId: number, dto: CreateAddressDto) {
        // Если новый адрес помечается как основной — снимаем флаг с остальных
        if (dto.isDefault) {
            await this.prisma.savedAddress.updateMany({
                where: { userId },
                data: { isDefault: false },
            });
        }

        return this.prisma.savedAddress.create({
            data: {
                userId,
                city: dto.city,
                addressText: dto.addressText,
                isDefault: dto.isDefault ?? false,
            },
        });
    }

    // Удалить адрес доставки (только свой)
    async deleteAddress(userId: number, addressId: number) {
        const address = await this.prisma.savedAddress.findUnique({
            where: { id: addressId },
        });

        if (!address) {
            throw new NotFoundException(`Адрес #${addressId} не найден`);
        }
        if (address.userId !== userId) {
            throw new ForbiddenException('Нет доступа к этому адресу');
        }

        await this.prisma.savedAddress.delete({ where: { id: addressId } });

        return { message: 'Адрес удалён' };
    }

    // Сделать адрес основным
    async setAddressDefault(userId: number, addressId: number) {
        const address = await this.prisma.savedAddress.findUnique({
            where: { id: addressId },
        });

        if (!address || address.userId !== userId) {
            throw new NotFoundException('Адрес не найден');
        }

        // Сбрасываем старый основной адрес
        await this.prisma.savedAddress.updateMany({
            where: { userId },
            data: { isDefault: false },
        });

        // Устанавливаем новый
        return this.prisma.savedAddress.update({
            where: { id: addressId },
            data: { isDefault: true },
        });
    }

    // ─── СОХРАНЁННЫЕ КАРТЫ ────────────────────────────────────────────────────

    // Добавить фейковую карту
    async addCard(userId: number, dto: CreateCardDto) {
        // Если новая карта помечается как основная — снимаем флаг с остальных
        if (dto.isDefault) {
            await this.prisma.savedCard.updateMany({
                where: { userId },
                data: { isDefault: false },
            });
        }

        return this.prisma.savedCard.create({
            data: {
                userId,
                brand: dto.brand,
                last4Digits: dto.last4Digits,
                cardHolder: dto.cardHolder,
                isDefault: dto.isDefault ?? false,
            },
            select: {
                id: true,
                brand: true,
                last4Digits: true,
                cardHolder: true,
                isDefault: true,
                createdAt: true,
            },
        });
    }

    // Удалить карту (только свою)
    async deleteCard(userId: number, cardId: number) {
        const card = await this.prisma.savedCard.findUnique({
            where: { id: cardId },
        });

        if (!card) {
            throw new NotFoundException(`Карта #${cardId} не найдена`);
        }
        if (card.userId !== userId) {
            throw new ForbiddenException('Нет доступа к этой карте');
        }

        await this.prisma.savedCard.delete({ where: { id: cardId } });

        return { message: 'Карта удалена' };
    }

    // Сделать карту основной
    async setCardDefault(userId: number, cardId: number) {
        const card = await this.prisma.savedCard.findUnique({
            where: { id: cardId },
        });

        if (!card || card.userId !== userId) {
            throw new NotFoundException('Карта не найдена');
        }

        // Сбрасываем старую основную карту
        await this.prisma.savedCard.updateMany({
            where: { userId },
            data: { isDefault: false },
        });

        // Устанавливаем новую
        return this.prisma.savedCard.update({
            where: { id: cardId },
            data: { isDefault: true },
        });
    }

    // ─── УДАЛЕНИЕ АККАУНТА ────────────────────────────────────────────────────

    async deleteMe(userId: number) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: { role: { select: { name: true } } },
        });
        if (!user) throw new NotFoundException('Пользователь не найден');

        // Если пользователь — администратор, проверяем что он не последний
        if (user.role.name === 'admin') {
            const adminCount = await this.prisma.user.count({
                where: { role: { name: 'admin' } },
            });
            if (adminCount <= 1) {
                throw new BadRequestException(
                    'Нельзя удалить единственного администратора системы',
                );
            }
        }
        await this.prisma.$transaction(async (tx) => {
            // 1. Сообщения чата (отправленные и полученные) — NoAction в схеме
            await tx.chatMessage.deleteMany({
                where: { OR: [{ userId }, { chatWithUserId: userId }] },
            });

            // 2. Отзывы пользователя (ReviewMedia каскадится из Review)
            await tx.review.deleteMany({ where: { userId } });

            // 3. Заказы: сначала Payment (нет каскада из Order), затем сам Order
            //    (OrderItem каскадится автоматически)
            const orderIds = (
                await tx.order.findMany({
                    where: { userId },
                    select: { id: true },
                })
            ).map((o) => o.id);
            if (orderIds.length > 0) {
                await tx.payment.deleteMany({ where: { orderId: { in: orderIds } } });
                await tx.order.deleteMany({ where: { id: { in: orderIds } } });
            }

            // 4. Остальные связи — у части есть каскад, но дублируем явно для надёжности
            await tx.favorite.deleteMany({ where: { userId } });
            await tx.userResponsibility.deleteMany({ where: { userId } });
            await tx.savedAddress.deleteMany({ where: { userId } });
            await tx.savedCard.deleteMany({ where: { userId } });

            // 5. Сам пользователь
            await tx.user.delete({ where: { id: userId } });
        });

        return { message: 'Аккаунт успешно удалён' };
    }

    // ─── ОТКАЗ ОТ ПРАВ АДМИНИСТРАТОРА ────────────────────────────────────────

    async demoteAdmin(userId: number) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: {
                role: { select: { name: true } },
            },
        });
        if (!user) throw new NotFoundException('Пользователь не найден');
        if (user.role.name !== 'admin') {
            throw new BadRequestException('Пользователь не является администратором');
        }

        // Проверяем, что в системе более одного администратора
        const adminCount = await this.prisma.user.count({
            where: { role: { name: 'admin' } },
        });
        if (adminCount <= 1) {
            throw new BadRequestException(
                'Нельзя отказаться от прав: вы единственный администратор системы',
            );
        }

        // Получаем роль employee
        const employeeRole = await this.prisma.role.findUnique({ where: { name: 'employee' } });
        if (!employeeRole) throw new NotFoundException('Роль сотрудника не найдена');

        // Получаем все полномочия и назначаем их пользователю (все галочки остаются)
        const allResponsibilities = await this.prisma.responsibility.findMany({
            select: { id: true },
        });

        return this.prisma.$transaction(async (tx) => {
            // Удаляем старые полномочия (у admin их не было, но на всякий случай)
            await tx.userResponsibility.deleteMany({ where: { userId } });

            // Назначаем все полномочия
            if (allResponsibilities.length > 0) {
                await tx.userResponsibility.createMany({
                    data: allResponsibilities.map((r) => ({
                        userId,
                        responsibilityId: r.id,
                    })),
                });
            }

            // Меняем роль на employee
            return tx.user.update({
                where: { id: userId },
                data: { roleId: employeeRole.id },
                select: {
                    id: true,
                    email: true,
                    username: true,
                    firstName: true,
                    lastName: true,
                    role: { select: { id: true, name: true, description: true } },
                },
            });
        });
    }

    // ─── СТАТИСТИКА КЛИЕНТОВ (для админки) ───────────────────────────────────

    async getClientsStats(adminId: number, search?: string) {
        const where: any = {
            role: { name: 'customer' }, // Только покупатели, не сотрудники
        };

        if (search) {
            where.OR = [
                { firstName: { contains: search } },
                { lastName: { contains: search } },
                { email: { contains: search } },
                { phone: { contains: search } },
            ];
        }

        const users = await this.prisma.user.findMany({
            where,
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                avatarUrl: true,
                status: true,
                createdAt: true,
                role: { select: { name: true } },
                orders: {
                    where: { status: { not: 'cart' } },
                    select: { id: true, totalAmount: true, createdAt: true, status: true },
                    orderBy: { createdAt: 'desc' },
                },
                // Непрочитанные сообщения от клиента (входящие для менеджера)
                chatMessages: {
                    where: {
                        chatWithUserId: adminId,
                        isRead: false,
                    },
                    select: { id: true },
                },
            },
            orderBy: { id: 'asc' },
        });

        return users.map((u) => ({
            id: u.id,
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email,
            phone: u.phone,
            avatarUrl: u.avatarUrl,
            status: u.status,
            createdAt: u.createdAt,
            role: u.role.name,
            ordersCount: u.orders.length,
            totalSpent: u.orders.reduce(
                (sum, o) => sum + Number(o.totalAmount),
                0,
            ),
            lastOrderDate: u.orders[0]?.createdAt ?? null, // orders уже отсортированы desc
            unreadMessagesCount: u.chatMessages.length,
            ordersList: u.orders, // Добавляем список заказов для фронтенда
        }));
    }
}
