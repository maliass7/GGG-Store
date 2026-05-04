import {
    Body,
    Controller,
    Delete,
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
import { CreateAddressDto } from './dto/create-address.dto';
import { CreateCardDto } from './dto/create-card.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    // GET /users/admin/clients-stats?search=... — статистика клиентов для админки
    @Get('admin/clients-stats')
    @UseGuards(RolesGuard)
    @Roles('admin', 'employee')
    getClientsStats(
        @Request() req: { user: JwtPayload },
        @Query('search') search?: string,
    ) {
        return this.usersService.getClientsStats(req.user.sub, search);
    }

    // GET /users/me — получить профиль (с publicName и счётчиком избранного)
    @Get('me')
    getMe(@Request() req: { user: JwtPayload }) {
        return this.usersService.getMe(req.user.sub);
    }

    // PATCH /users/me — обновить профиль (firstName, lastName, phone, avatarUrl, publicName)
    @Patch('me')
    updateMe(
        @Request() req: { user: JwtPayload },
        @Body() dto: UpdateProfileDto,
    ) {
        return this.usersService.updateMe(req.user.sub, dto);
    }

    // DELETE /users/me — удалить свой аккаунт
    @Delete('me')
    deleteMe(@Request() req: { user: JwtPayload }) {
        return this.usersService.deleteMe(req.user.sub);
    }

    // PATCH /users/me/demote-admin — отказаться от прав администратора
    @Patch('me/demote-admin')
    demoteAdmin(@Request() req: { user: JwtPayload }) {
        return this.usersService.demoteAdmin(req.user.sub);
    }

    // ─── АДРЕСА ДОСТАВКИ ─────────────────────────────────────────────────────

    // POST /users/me/addresses — добавить адрес
    @Post('me/addresses')
    addAddress(
        @Request() req: { user: JwtPayload },
        @Body() dto: CreateAddressDto,
    ) {
        return this.usersService.addAddress(req.user.sub, dto);
    }

    // DELETE /users/me/addresses/:id — удалить адрес
    @Delete('me/addresses/:id')
    deleteAddress(
        @Request() req: { user: JwtPayload },
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.usersService.deleteAddress(req.user.sub, id);
    }

    // PATCH /users/me/addresses/:id/default — сделать адрес основным
    @Patch('me/addresses/:id/default')
    setAddressDefault(
        @Request() req: { user: JwtPayload },
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.usersService.setAddressDefault(req.user.sub, id);
    }

    // ─── СОХРАНЁННЫЕ КАРТЫ ───────────────────────────────────────────────────

    // POST /users/me/cards — добавить карту
    @Post('me/cards')
    addCard(
        @Request() req: { user: JwtPayload },
        @Body() dto: CreateCardDto,
    ) {
        return this.usersService.addCard(req.user.sub, dto);
    }

    // DELETE /users/me/cards/:id — удалить карту
    @Delete('me/cards/:id')
    deleteCard(
        @Request() req: { user: JwtPayload },
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.usersService.deleteCard(req.user.sub, id);
    }

    // PATCH /users/me/cards/:id/default — сделать карту основной
    @Patch('me/cards/:id/default')
    setCardDefault(
        @Request() req: { user: JwtPayload },
        @Param('id', ParseIntPipe) id: number,
    ) {
        return this.usersService.setCardDefault(req.user.sub, id);
    }
}
