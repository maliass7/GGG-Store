import {
    Controller,
    Get,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminAnalyticsService } from './admin-analytics.service';

@ApiTags('Admin Analytics')
@Controller('admin/analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'employee')
export class AdminAnalyticsController {
    constructor(private readonly adminAnalyticsService: AdminAnalyticsService) { }

    @Get('dashboard')
    @ApiOperation({
        summary: 'Данные для дашборда B2B-панели (admin/employee)',
    })
    getDashboard() {
        return this.adminAnalyticsService.getDashboard();
    }

    @Get('stats')
    @ApiOperation({
        summary: 'Статистика для графиков по периодам (упр.)',
    })
    getStats(@Query('period') period: 'day' | 'week' | 'month' | 'year') {
        return this.adminAnalyticsService.getStatsFull(period || 'week');
    }

    @Get('stats-full')
    @ApiOperation({
        summary: 'Полная статистика для страницы Аналитики',
    })
    getStatsFull(@Query('period') period: 'day' | 'week' | 'month' | 'year') {
        return this.adminAnalyticsService.getStatsFull(period || 'year');
    }
}
