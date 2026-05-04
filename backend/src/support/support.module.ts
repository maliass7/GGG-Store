import { Module } from '@nestjs/common';
import { SupportController, SupportStaffController } from './support.controller';
import { SupportService } from './support.service';

@Module({
    controllers: [SupportController, SupportStaffController],
    providers: [SupportService],
})
export class SupportModule {}
