import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class HandoverDto {
    @ApiPropertyOptional({ description: 'Способ оплаты, если заказ не был оплачен' })
    @IsOptional()
    @IsString()
    paymentMethod?: string;
}
