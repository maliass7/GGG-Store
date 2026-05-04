import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateProfileDto {
    @IsOptional()
    @IsString()
    firstName?: string;

    @IsOptional()
    @IsString()
    lastName?: string;

    @IsOptional()
    @IsEmail({}, { message: 'Некорректный формат email' })
    email?: string;

    @IsOptional()
    @IsString()
    @MinLength(6, { message: 'Пароль должен быть не менее 6 символов' })
    password?: string;

    @IsOptional()
    @IsString()
    phone?: string;

    @IsOptional()
    @IsString()
    avatarUrl?: string;

    @IsOptional()
    @IsString()
    publicName?: string;

    @IsOptional()
    @IsString()
    @MinLength(3, { message: 'Логин должен быть не менее 3 символов' })
    username?: string;
}
