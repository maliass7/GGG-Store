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

        const [
            salesThisWeekRaw, salesLastWeekRaw, ordersThisWeek, ordersLastWeek,
            stockAgg, activeClients, activeClientsLastMonth,
            lastOrders, lowStockProducts,
        ] = await Promise.all([
            this.prisma.order.aggregate({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: weekAgo } }, _sum: { totalAmount: true } }),
            this.prisma.order.aggregate({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: twoWeeksAgo, lt: weekAgo } }, _sum: { totalAmount: true } }),
            this.prisma.order.count({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: weekAgo } } }),
            this.prisma.order.count({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
            this.prisma.product.aggregate({ where: { isActive: true }, _sum: { stockQuantity: true }, _count: { _all: true } }),
            this.prisma.user.count({ where: { role: { name: 'customer' } } }),
            this.prisma.user.count({ where: { role: { name: 'customer' }, createdAt: { lt: monthAgo } } }),
            this.prisma.order.findMany({ where: { status: { not: 'cart' } }, orderBy: { createdAt: 'desc' }, take: 5, include: { user: { select: { firstName: true, lastName: true } }, payments: { select: { paymentMethod: true } } } }),
            this.prisma.product.findMany({ where: { stockQuantity: { lte: 10 } }, orderBy: { stockQuantity: 'asc' }, select: { id: true, name: true, stockQuantity: true, sku: true } }),
        ]);

        const charts = await this.buildCharts(weekAgo);
        const salesThis = Number(salesThisWeekRaw._sum.totalAmount ?? 0);
        const salesLast = Number(salesLastWeekRaw._sum.totalAmount ?? 0);

        return {
            kpi: {
                salesWeekly: salesThis,
                salesGrowthPercent: this.calcGrowth(salesThis, salesLast),
                ordersWeekly: ordersThisWeek,
                ordersGrowthPercent: this.calcGrowth(ordersThisWeek, ordersLastWeek),
                totalStock: stockAgg._count._all ?? 0,
                lowStockCount: lowStockProducts.length,
                activeClients,
                clientsGrowthPercent: this.calcGrowth(activeClients, activeClientsLastMonth),
            },
            charts,
            lastOrders,
            lowStockProducts,
        };
    }

    private async buildCharts(from: Date) {
        const orders = await this.prisma.order.findMany({
            where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: from } },
            select: { createdAt: true, totalAmount: true },
        });

        const days: any[] = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(); d.setDate(d.getDate() - i);
            days.push({ date: d.toISOString().slice(0, 10), sales: 0, ordersCount: 0 });
        }
        for (const order of orders) {
            const dayKey = order.createdAt!.toISOString().slice(0, 10);
            const slot = days.find((d) => d.date === dayKey);
            if (slot) { slot.sales += Number(order.totalAmount); slot.ordersCount += 1; }
        }
        return days;
    }

    async getStatsFull(period: 'day' | 'week' | 'month' | 'year') {
        const now = new Date();
        const { start, end, prevStart, prevEnd, pointsCount, groupLabel } = this.getPeriodRange(period, now);

        const [currentKPI, prevKPI, dynamics, categoryStats, topProducts] = await Promise.all([
            this.getKPI(start, end),
            this.getKPI(prevStart, prevEnd),
            this.getDynamics(period, start, end, pointsCount, groupLabel),
            this.getCategoryStats(start, end),
            this.getTopProducts(start, end),
        ]);

        const trends = {
            revenue: this.calcGrowth(currentKPI.revenue, prevKPI.revenue),
            orders: this.calcGrowth(currentKPI.orders, prevKPI.orders),
        };

        const forecast = this.buildForecast(categoryStats, topProducts.byCount as any, trends);

        return {
            kpi: {
                revenue: { value: currentKPI.revenue, growth: trends.revenue },
                orders: { value: currentKPI.orders, growth: trends.orders },
                clients: { value: currentKPI.clients, growth: this.calcGrowth(currentKPI.clients, prevKPI.clients) },
                avgCheck: { value: currentKPI.avgCheck, growth: this.calcGrowth(currentKPI.avgCheck, prevKPI.avgCheck) },
            },
            dynamics,
            categories: categoryStats,
            topProducts,
            forecast,
        };
    }

    private buildForecast(
        salesByCategory: { name: string; revenue: number }[],
        topProducts: { name: string; count: number }[],
        trends: { revenue: number | null; orders: number | null },
    ) {
        const items: { type: 'growth' | 'decline'; message: string }[] = [];

        if (salesByCategory.length > 0) {
            const topCat = salesByCategory.sort((a, b) => b.revenue - a.revenue)[0];
            items.push({
                type: 'growth',
                message: `Прогнозируется увеличение спроса на ${topCat.name.toLowerCase()} на 15% в следующем периоде. ` +
                    (topProducts[0]
                        ? `Рекомендуется увеличить запасы "${topProducts[0].name}".`
                        : ''),
            });
        }

        if (salesByCategory.length > 2) {
            const bottomCat = salesByCategory.sort((a, b) => a.revenue - b.revenue)[0];
            items.push({
                type: 'decline',
                message: `Ожидается временное снижение интереса к ${bottomCat.name.toLowerCase()}. ` +
                    'Рассмотрите проведение специальных акций для стимулирования спроса.',
            });
        }

        if (trends.revenue !== null) {
            if (trends.revenue > 10) {
                items.push({
                    type: 'growth',
                    message: `Выручка выросла на ${trends.revenue}% по сравнению с предыдущим периодом. Тренд положительный.`,
                });
            } else if (trends.revenue < -5) {
                items.push({
                    type: 'decline',
                    message: `Выручка снизилась на ${Math.abs(trends.revenue)}%. Рекомендуется проверить ценообразование.`,
                });
            }
        }

        return items;
    }

    private getPeriodRange(period: string, now: Date) {
        let start = new Date(now);
        let pointsCount: number;
        let groupLabel: (date: Date) => string;

        if (period === 'day') { start.setHours(start.getHours() - 24); pointsCount = 24; groupLabel = (d) => `${d.getHours()}:00`; }
        else if (period === 'month') { start.setDate(start.getDate() - 30); pointsCount = 30; groupLabel = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }); }
        else if (period === 'year') { start.setFullYear(start.getFullYear() - 1); pointsCount = 12; groupLabel = (d) => d.toLocaleDateString('ru-RU', { month: 'short' }); }
        else { start.setDate(start.getDate() - 7); pointsCount = 7; groupLabel = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }); }

        const duration = now.getTime() - start.getTime();
        return { start, end: now, prevStart: new Date(start.getTime() - duration), prevEnd: start, pointsCount, groupLabel };
    }

    private async getKPI(start: Date, end: Date) {
        const [agg, clientsCount] = await Promise.all([
            this.prisma.order.aggregate({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: start, lte: end } }, _sum: { totalAmount: true }, _count: { _all: true } }),
            this.prisma.order.groupBy({ by: ['userId'], where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: start, lte: end } } }),
        ]);
        const revenue = Number(agg._sum.totalAmount || 0);
        const orders = agg._count._all || 0;
        return { revenue, orders, clients: clientsCount.length, avgCheck: orders > 0 ? +(revenue / orders).toFixed(0) : 0 };
    }

    private calcGrowth(current: number, prev: number) {
        if (prev <= 0) return current > 0 ? 100 : 0;
        return +((current - prev) / prev * 100).toFixed(1);
    }

    private async getDynamics(period: string, start: Date, end: Date, pointsCount: number, groupLabel: (d: Date) => string) {
        const orders = await this.prisma.order.findMany({ where: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: start, lte: end } }, select: { createdAt: true, totalAmount: true } });
        const points: any[] = [];
        for (let i = pointsCount - 1; i >= 0; i--) {
            const d = new Date(end);
            if (period === 'day') d.setHours(d.getHours() - i, 0, 0, 0);
            else if (period === 'year') d.setMonth(d.getMonth() - i, 1);
            else d.setDate(d.getDate() - i);
            points.push({ label: groupLabel(d), revenue: 0, orders: 0 });
        }
        for (const order of orders) {
            const label = groupLabel(new Date(order.createdAt!));
            const p = points.find(x => x.label === label);
            if (p) { p.revenue += Number(order.totalAmount); p.orders += 1; }
        }
        return points;
    }

    private async getCategoryStats(start: Date, end: Date) {
        const items = await this.prisma.orderItem.findMany({ where: { order: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: start, lte: end } } }, include: { product: { include: { category: true } } } });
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
        const items = await this.prisma.orderItem.findMany({ where: { order: { status: { notIn: ['cart', 'cancelled'] }, createdAt: { gte: start, lte: end } } }, include: { product: true } });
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
