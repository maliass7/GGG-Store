import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateTicketDto {
    @IsString()
    @IsNotEmpty({ message: 'Тема обращения не может быть пустой' })
    @MaxLength(500, { message: 'Максимум 500 символов' })
    subject: string;
}
