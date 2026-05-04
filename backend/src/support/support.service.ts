import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { SendTicketMessageDto } from './dto/send-ticket-message.dto';

// Выборка данных тикета для ответов API
const TICKET_SELECT = {
    id: true,
    subject: true,
    status: true,
    createdAt: true,
    claimedAt: true,
    closedAt: true,
    client: { select: { id: true, publicName: true, email: true, avatarUrl: true } },
    assignedTo: { select: { id: true, publicName: true, email: true, avatarUrl: true } },
};

// Выборка сообщения внутри тикета
const MESSAGE_SELECT = {
    id: true,
    text: true,
    isRead: true,
    createdAt: true,
    ticketId: true,
    user: { select: { id: true, publicName: true, avatarUrl: true } },
};

@Injectable()
export class SupportService {
    constructor(private readonly prisma: PrismaService) {}

    // ── КЛИЕНТ: создать обращение ────────────────────────────────────────────────
    async createTicket(clientId: number, dto: CreateTicketDto) {
        // Запрещаем создавать новый тикет, если у клиента уже есть открытый
        const existing = await this.prisma.supportTicket.findFirst({
            where: { clientId, status: { in: ['open', 'claimed'] } },
        });
        if (existing) {
            throw new BadRequestException(
                'У вас уже есть открытое обращение. Дождитесь его закрытия.',
            );
        }

        const ticket = await this.prisma.supportTicket.create({
            data: {
                clientId,
                subject: dto.subject,
                status: 'open',
            },
            select: TICKET_SELECT,
        });

        // Первое сообщение в тикете = subject клиента
        await this.prisma.chatMessage.create({
            data: {
                userId: clientId,
                chatWithUserId: clientId, // "сам себе" — зарезервированный паттерн для тикетов
                text: dto.subject,
                ticketId: ticket.id,
            },
        });

        return ticket;
    }

    // ── КЛИЕНТ: мой активный тикет ──────────────────────────────────────────────
    async getMyTicket(clientId: number) {
        const ticket = await this.prisma.supportTicket.findFirst({
            where: { clientId, status: { in: ['open', 'claimed'] } },
            select: TICKET_SELECT,
        });
        return ticket ?? null;
    }

    // ── КЛИЕНТ: история тикетов ─────────────────────────────────────────────────
    async getMyTicketHistory(clientId: number) {
        return this.prisma.supportTicket.findMany({
            where: { clientId },
            orderBy: { createdAt: 'desc' },
            select: TICKET_SELECT,
        });
    }

    // ── СОТРУДНИК: список открытых тикетов (очередь) ────────────────────────────
    async getOpenTickets() {
        return this.prisma.supportTicket.findMany({
            where: { status: 'open' },
            orderBy: { createdAt: 'asc' }, // сначала самые старые
            select: TICKET_SELECT,
        });
    }

    // ── СОТРУДНИК: мои тикеты в работе ──────────────────────────────────────────
    async getMyClaimedTickets(staffId: number) {
        return this.prisma.supportTicket.findMany({
            where: { assignedToId: staffId, status: 'claimed' },
            orderBy: { claimedAt: 'asc' },
            select: TICKET_SELECT,
        });
    }

    // ── СОТРУДНИК: взять тикет в работу ─────────────────────────────────────────
    async claimTicket(ticketId: number, staffId: number) {
        const ticket = await this.prisma.supportTicket.findUnique({
            where: { id: ticketId },
        });

        if (!ticket) {
            throw new NotFoundException(`Тикет #${ticketId} не найден`);
        }
        if (ticket.status !== 'open') {
            throw new BadRequestException(
                `Тикет уже ${ticket.status === 'claimed' ? 'взят в работу' : 'закрыт'}`,
            );
        }

        return this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: {
                status: 'claimed',
                assignedToId: staffId,
                claimedAt: new Date(),
            },
            select: TICKET_SELECT,
        });
    }

    // ── СОТРУДНИК: закрыть тикет ─────────────────────────────────────────────────
    async closeTicket(ticketId: number, staffId: number) {
        const ticket = await this.prisma.supportTicket.findUnique({
            where: { id: ticketId },
        });

        if (!ticket) {
            throw new NotFoundException(`Тикет #${ticketId} не найден`);
        }
        if (ticket.status === 'closed') {
            throw new BadRequestException('Тикет уже закрыт');
        }
        // Закрыть может только тот, кто взял тикет, или admin
        if (ticket.assignedToId !== staffId) {
            throw new ForbiddenException('Вы не можете закрыть чужой тикет');
        }

        return this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: { status: 'closed', closedAt: new Date() },
            select: TICKET_SELECT,
        });
    }

    // ── ОБЩЕЕ: история сообщений тикета ─────────────────────────────────────────
    async getTicketMessages(ticketId: number, requesterId: number) {
        const ticket = await this.prisma.supportTicket.findUnique({
            where: { id: ticketId },
        });
        if (!ticket) {
            throw new NotFoundException(`Тикет #${ticketId} не найден`);
        }

        // Доступ: клиент-владелец или сотрудник/admin
        const user = await this.prisma.user.findUnique({
            where: { id: requesterId },
            select: { role: { select: { name: true } } },
        });
        const isStaff = user?.role.name === 'admin' || user?.role.name === 'employee';

        if (!isStaff && ticket.clientId !== requesterId) {
            throw new ForbiddenException('Нет доступа к этому тикету');
        }

        // Помечаем входящие сообщения как прочитанные
        await this.prisma.chatMessage.updateMany({
            where: {
                ticketId,
                userId: { not: requesterId }, // чужие сообщения
                isRead: false,
            },
            data: { isRead: true },
        });

        return this.prisma.chatMessage.findMany({
            where: { ticketId },
            orderBy: { createdAt: 'asc' },
            select: MESSAGE_SELECT,
        });
    }

    // ── ОБЩЕЕ: отправить сообщение в тикет ──────────────────────────────────────
    async sendTicketMessage(ticketId: number, senderId: number, dto: SendTicketMessageDto) {
        const ticket = await this.prisma.supportTicket.findUnique({
            where: { id: ticketId },
        });
        if (!ticket) {
            throw new NotFoundException(`Тикет #${ticketId} не найден`);
        }
        if (ticket.status === 'closed') {
            throw new BadRequestException('Нельзя писать в закрытый тикет');
        }

        // Проверяем доступ: клиент-владелец или сотрудник/admin
        const user = await this.prisma.user.findUnique({
            where: { id: senderId },
            select: { role: { select: { name: true } } },
        });
        const isStaff = user?.role.name === 'admin' || user?.role.name === 'employee';

        if (!isStaff && ticket.clientId !== senderId) {
            throw new ForbiddenException('Нет доступа к этому тикету');
        }

        // Если сотрудник ещё не взял тикет — автоматически берём в работу
        if (isStaff && ticket.status === 'open') {
            await this.prisma.supportTicket.update({
                where: { id: ticketId },
                data: { status: 'claimed', assignedToId: senderId, claimedAt: new Date() },
            });
        }

        // Определяем получателя: если пишет клиент — получатель assignedTo, иначе — клиент
        const receiverId = isStaff ? ticket.clientId : (ticket.assignedToId ?? senderId);

        return this.prisma.chatMessage.create({
            data: {
                userId: senderId,
                chatWithUserId: receiverId,
                text: dto.text,
                ticketId,
            },
            select: MESSAGE_SELECT,
        });
    }

    // ── ADMIN: все тикеты с фильтром ─────────────────────────────────────────────
    async getAllTickets(status?: string) {
        return this.prisma.supportTicket.findMany({
            where: status ? { status } : {},
            orderBy: { createdAt: 'desc' },
            select: TICKET_SELECT,
        });
    }
}
