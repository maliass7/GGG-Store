import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminAnalyticsService {
    constructor(private readonly prisma: PrismaService) { }

    async getDashboard() {
        const now = new Date();
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        const twoWeeksAgo = new Date(now);
        twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
        const monthAgo = new Date(now);
        monthAgo.setDate(monthAgo.getDate() - 30);

        // ─── KPI карточки (параллельные агрегации) ───────────────────────────
        const [
            salesThisWeekRaw,
            salesLastWeekRaw,
            ordersThisWeek,
            ordersLastWeek,
            stockAgg,
            activeClients,
            activeClientsLastMonth,
            lastOrders,
            lowStockProducts,
        ] = await Promise.all([
            // Продажи за текущие 7 дней
            this.prisma.order.aggregate({
                where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: weekAgo } },
                _sum: { totalAmount: true },
            }),
            // Продажи за предыдущие 7 дней
            this.prisma.order.aggregate({
                where: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: twoWeeksAgo, lt: weekAgo },
                },
                _sum: { totalAmount: true },
            }),
            // Кол-во заказов за эту неделю
            this.prisma.order.count({
                where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: weekAgo } },
            }),
            // Кол-во заказов за прошлую неделю
            this.prisma.order.count({
                where: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: twoWeeksAgo, lt: weekAgo },
                },
            }),
            // Суммарный склад
            this.prisma.product.aggregate({
                where: { isActive: true },
                _sum: { stockQuantity: true },
                _count: { _all: true },
            }),
            // Активные клиенты (с хотя бы одним успешным заказом)
            this.prisma.user.count({
                where: {
                    role: { name: 'customer' },
                    orders: {
                        some: { status: { notIn: ['cart', 'cancelled'] } },
                    },
                },
            }),
            // Клиенты месяц назад (для % роста)
            this.prisma.user.count({
                where: {
                    role: { name: 'customer' },
                    orders: {
                        some: {
                            status: { notIn: ['cart', 'cancelled'] },
                            createdAt: { lt: monthAgo },
                        },
                    },
                },
            }),
            // Последние 5 заказов
            this.prisma.order.findMany({
                where: { status: { not: 'cart' } },
                orderBy: { createdAt: 'desc' },
                take: 5,
                include: {
                    user: { select: { firstName: true, lastName: true } },
                    payments: { select: { paymentMethod: true } },
                },
            }),
            // Товары с низкими остатками (≤ 5 шт.)
            this.prisma.product.findMany({
                where: { isActive: true, stockQuantity: { lte: 5 } },
                orderBy: { stockQuantity: 'asc' },
                select: { id: true, name: true, stockQuantity: true, sku: true },
            }),
        ]);

        // ─── Данные для графиков (7 дней по дням) ────────────────────────────
        const charts = await this.buildCharts(weekAgo);

        // ─── Вычисляем % изменений ───────────────────────────────────────────
        const salesThis = Number(salesThisWeekRaw._sum.totalAmount ?? 0);
        const salesLast = Number(salesLastWeekRaw._sum.totalAmount ?? 0);
        const salesGrowthPercent = salesLast > 0
            ? +((salesThis - salesLast) / salesLast * 100).toFixed(1)
            : null;

        const ordersGrowthPercent = ordersLastWeek > 0
            ? +((ordersThisWeek - ordersLastWeek) / ordersLastWeek * 100).toFixed(1)
            : null;

        const clientsGrowthPercent = activeClientsLastMonth > 0
            ? +((activeClients - activeClientsLastMonth) / activeClientsLastMonth * 100).toFixed(1)
            : null;

        return {
            kpi: {
                salesWeekly: salesThis,
                salesGrowthPercent,
                ordersWeekly: ordersThisWeek,
                ordersGrowthPercent,
                totalStock: stockAgg._sum.stockQuantity ?? 0,
                lowStockCount: lowStockProducts.length,
                activeClients,
                clientsGrowthPercent,
            },
            charts,
            lastOrders,
            lowStockProducts,
        };
    }

    // Группировка по дням за последние 7 суток (для Dashboard)
    private async buildCharts(from: Date) {
        const orders = await this.prisma.order.findMany({
            where: {
                status: { notIn: ['cart', 'cancelled'] },
                createdAt: { gte: from },
            },
            select: {
                createdAt: true,
                totalAmount: true,
            },
        });

        const days: { date: string; sales: number; ordersCount: number }[] = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            days.push({
                date: d.toISOString().slice(0, 10), // "YYYY-MM-DD"
                sales: 0,
                ordersCount: 0,
            });
        }

        // Накапливаем данные из заказов
        for (const order of orders) {
            const dayKey = order.createdAt!.toISOString().slice(0, 10);
            const slot = days.find((d) => d.date === dayKey);
            if (slot) {
                slot.sales += Number(order.totalAmount);
                slot.ordersCount += 1;
            }
        }

        return days;
    }

    async getStatsFull(period: 'day' | 'week' | 'month' | 'year') {
        const now = new Date();
        const { start: currentStart, end: currentEnd, prevStart, prevEnd, pointsCount, groupLabel } = this.getPeriodRange(period, now);

        // 1. KPI и их рост
        const [currentKPI, prevKPI, dynamics, categoryStats, topProducts] = await Promise.all([
            this.getKPI(currentStart, currentEnd),
            this.getKPI(prevStart, prevEnd),
            this.getDynamics(period, currentStart, currentEnd, pointsCount, groupLabel),
            this.getCategoryStats(currentStart, currentEnd),
            this.getTopProducts(currentStart, currentEnd),
        ]);

        return {
            kpi: {
                revenue: {
                    value: currentKPI.revenue,
                    growth: this.calcGrowth(currentKPI.revenue, prevKPI.revenue),
                },
                orders: {
                    value: currentKPI.orders,
                    growth: this.calcGrowth(currentKPI.orders, prevKPI.orders),
                },
                clients: {
                    value: currentKPI.clients,
                    growth: this.calcGrowth(currentKPI.clients, prevKPI.clients),
                },
                avgCheck: {
                    value: currentKPI.avgCheck,
                    growth: this.calcGrowth(currentKPI.avgCheck, prevKPI.avgCheck),
                },
            },
            dynamics,
            categories: categoryStats,
            topProducts,
        };
    }

    private getPeriodRange(period: string, now: Date) {
        let start = new Date(now);
        let pointsCount: number;
        let groupLabel: (date: Date) => string;

        if (period === 'day') {
            start.setHours(start.getHours() - 24);
            pointsCount = 24;
            groupLabel = (d) => `${d.getHours()}:00`;
        } else if (period === 'month') {
            start.setDate(start.getDate() - 30);
            pointsCount = 30;
            groupLabel = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
        } else if (period === 'year') {
            start.setFullYear(start.getFullYear() - 1);
            pointsCount = 12;
            groupLabel = (d) => d.toLocaleDateString('ru-RU', { month: 'short' });
        } else {
            // week (default)
            start.setDate(start.getDate() - 7);
            pointsCount = 7;
            groupLabel = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
        }

        const duration = now.getTime() - start.getTime();
        const prevStart = new Date(start.getTime() - duration);
        const prevEnd = start;

        return { start, end: now, prevStart, prevEnd, pointsCount, groupLabel };
    }

    private async getKPI(start: Date, end: Date) {
        const [agg, clientsCount] = await Promise.all([
            this.prisma.order.aggregate({
                where: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: start, lte: end },
                },
                _sum: { totalAmount: true },
                _count: { _all: true },
            }),
            this.prisma.order.groupBy({
                by: ['userId'],
                where: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: start, lte: end },
                },
            }),
        ]);

        const revenue = Number(agg._sum.totalAmount || 0);
        const orders = agg._count._all || 0;
        const clients = clientsCount.length;
        const avgCheck = orders > 0 ? +(revenue / orders).toFixed(0) : 0;

        return { revenue, orders, clients, avgCheck };
    }

    private calcGrowth(current: number, prev: number) {
        if (prev === 0) return current > 0 ? 100 : 0;
        return +((current - prev) / prev * 100).toFixed(1);
    }

    private async getDynamics(period: string, start: Date, end: Date, pointsCount: number, groupLabel: (d: Date) => string) {
        const orders = await this.prisma.order.findMany({
            where: {
                status: { notIn: ['cart', 'cancelled'] },
                createdAt: { gte: start, lte: end },
            },
            select: { createdAt: true, totalAmount: true },
        });

        const points: { label: string; revenue: number; orders: number }[] = [];
        const now = new Date(end);

        for (let i = pointsCount - 1; i >= 0; i--) {
            const d = new Date(now);
            if (period === 'day') d.setHours(d.getHours() - i, 0, 0, 0);
            else if (period === 'year') d.setMonth(d.getMonth() - i, 1);
            else d.setDate(d.getDate() - i);

            points.push({ label: groupLabel(d), revenue: 0, orders: 0 });
        }

        for (const order of orders) {
            const label = groupLabel(new Date(order.createdAt!));
            const p = points.find(x => x.label === label);
            if (p) {
                p.revenue += Number(order.totalAmount);
                p.orders += 1;
            }
        }
        return points;
    }

    private async getCategoryStats(start: Date, end: Date) {
        const items = await this.prisma.orderItem.findMany({
            where: {
                order: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: start, lte: end },
                },
            },
            include: { product: { include: { category: true } } },
        });

        const stats: Record<string, { revenue: number; count: number }> = {};
        for (const item of items) {
            const cat = item.product.category?.name || 'Без категории';
            if (!stats[cat]) stats[cat] = { revenue: 0, count: 0 };
            stats[cat].revenue += Number(item.priceAtMoment) * item.quantity;
            stats[cat].count += item.quantity;
        }

        return Object.entries(stats).map(([name, s]) => ({ name, ...s }));
    }

    private async getTopProducts(start: Date, end: Date) {
        const items = await this.prisma.orderItem.findMany({
            where: {
                order: {
                    status: { notIn: ['cart', 'cancelled'] },
                    createdAt: { gte: start, lte: end },
                },
            },
            include: { product: true },
        });

        const prodMap: Record<number, { name: string; revenue: number; count: number }> = {};
        for (const item of items) {
            const id = item.productId;
            if (!prodMap[id]) prodMap[id] = { name: item.product.name, revenue: 0, count: 0 };
            prodMap[id].revenue += Number(item.priceAtMoment) * item.quantity;
            prodMap[id].count += item.quantity;
        }

        const all = Object.values(prodMap);

        return {
            byRevenue: [...all].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
            byCount: [...all].sort((a, b) => b.count - a.count).slice(0, 5),
        };
    }
}
