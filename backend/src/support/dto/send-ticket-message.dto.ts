import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SendTicketMessageDto {
    @IsString()
    @IsNotEmpty({ message: 'Текст сообщения не может быть пустым' })
    @MaxLength(2000, { message: 'Максимум 2000 символов' })
    text: string;
}
