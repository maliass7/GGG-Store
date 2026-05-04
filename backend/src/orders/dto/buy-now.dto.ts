import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class BuyNowDto {
    @ApiProperty({ description: 'ID товара' })
    @IsInt()
    productId: number;

    @ApiPropertyOptional({ description: 'Количество', default: 1, minimum: 1 })
    @IsInt()
    @Min(1)
    @Type(() => Number)
    quantity: number = 1;

    @ApiProperty({
        description: 'Тип доставки',
        enum: ['courier', 'pickup', 'post'],
    })
    @IsString()
    @IsNotEmpty()
    @IsIn(['courier', 'pickup', 'post'])
    deliveryType: string;

    @ApiProperty({ description: 'Адрес доставки' })
    @IsString()
    @IsNotEmpty()
    deliveryAddress: string;

    @ApiProperty({ description: 'Способ оплаты', examples: ['card', 'sbp', 'cash'] })
    @IsString()
    @IsNotEmpty()
    paymentMethod: string;

    @ApiPropertyOptional({ description: 'Дата доставки с' })
    @IsOptional()
    @IsDateString({}, { message: 'deliveryDateFrom должен быть датой в формате ISO 8601' })
    deliveryDateFrom?: string;

    @ApiPropertyOptional({ description: 'Дата доставки по' })
    @IsOptional()
    @IsDateString({}, { message: 'deliveryDateTo должен быть датой в формате ISO 8601' })
    deliveryDateTo?: string;

    @ApiPropertyOptional({ description: 'Временной слот доставки' })
    @IsOptional()
    @IsString()
    deliveryTimeSlot?: string;
}
