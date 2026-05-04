import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Request,
    UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { SendTicketMessageDto } from './dto/send-ticket-message.dto';
import { SupportService } from './support.service';

// ── Клиентские маршруты (роль: customer) ────────────────────────────────────────
@Controller('support')
@UseGuards(JwtAuthGuard)
export class SupportController {
    constructor(private readonly supportService: SupportService) {}

    // POST /support/tickets — клиент создаёт обращение
    @Post('tickets')
    createTicket(
        @Request() req: { user: JwtPayload },
        @Body() dto: CreateTicketDto,
    ) {
        return this.supportService.createTicket(req.user.sub, dto);
    }

    // GET /support/tickets/my — клиент видит свой активный тикет
    @Get('tickets/my')
    getMyTicket(@Request() req: { user: JwtPayload }) {
        return this.supportService.getMyTicket(req.user.sub);
    }

    // GET /support/tickets/history — история тикетов клиента
    @Get('tickets/history')
    getMyTicketHistory(@Request() req: { user: JwtPayload }) {
        return this.supportService.getMyTicketHistory(req.user.sub);
    }

    // GET /support/tickets/:id/messages — история сообщений (клиент или сотрудник)
    @Get('tickets/:id/messages')
    getMessages(
        @Param('id', ParseIntPipe) ticketId: number,
        @Request() req: { user: JwtPayload },
    ) {
        return this.supportService.getTicketMessages(ticketId, req.user.sub);
    }

    // POST /support/tickets/:id/messages — отправить сообщение (клиент или сотрудник)
    @Post('tickets/:id/messages')
    sendMessage(
        @Param('id', ParseIntPipe) ticketId: number,
        @Request() req: { user: JwtPayload },
        @Body() dto: SendTicketMessageDto,
    ) {
        return this.supportService.sendTicketMessage(ticketId, req.user.sub, dto);
    }
}

// ── Маршруты для сотрудников и администраторов ──────────────────────────────────
@Controller('support/staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'employee')
export class SupportStaffController {
    constructor(private readonly supportService: SupportService) {}

    // GET /support/staff/queue — очередь открытых тикетов
    @Get('queue')
    getQueue() {
        return this.supportService.getOpenTickets();
    }

    // GET /support/staff/my-tickets — тикеты, взятые текущим сотрудником
    @Get('my-tickets')
    getMyClaimedTickets(@Request() req: { user: JwtPayload }) {
        return this.supportService.getMyClaimedTickets(req.user.sub);
    }

    // PATCH /support/staff/tickets/:id/claim — взять тикет в работу
    @Patch('tickets/:id/claim')
    claimTicket(
        @Param('id', ParseIntPipe) ticketId: number,
        @Request() req: { user: JwtPayload },
    ) {
        return this.supportService.claimTicket(ticketId, req.user.sub);
    }

    // PATCH /support/staff/tickets/:id/close — закрыть тикет
    @Patch('tickets/:id/close')
    closeTicket(
        @Param('id', ParseIntPipe) ticketId: number,
        @Request() req: { user: JwtPayload },
    ) {
        return this.supportService.closeTicket(ticketId, req.user.sub);
    }

    // GET /support/staff/all?status=open|claimed|closed — все тикеты (admin)
    @Get('all')
    getAllTickets(@Query('status') status?: string) {
        return this.supportService.getAllTickets(status);
    }
}
