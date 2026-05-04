import {
    IsEmail,
    IsNotEmpty,
    IsString,
    Matches,
    MinLength,
} from 'class-validator';

export class RegisterDto {
    @IsString()
    @IsNotEmpty({ message: 'Имя не может быть пустым' })
    firstName: string;

    @IsString()
    @IsNotEmpty({ message: 'Фамилия не может быть пустой' })
    lastName: string;

    @IsEmail({}, { message: 'Некорректный email' })
    email: string;

    @IsString()
    @MinLength(6, { message: 'Логин должен быть не менее 6 символов' })
    @Matches(/^[a-zA-Z0-9_]+$/, {
        message: 'Логин может содержать только латинские буквы, цифры и _',
    })
    username: string;

    @IsString()
    @IsNotEmpty({ message: 'Телефон не может быть пустым' })
    @Matches(/^\+?[0-9\s\-()]{10,20}$/, {
        message:
            'Телефон должен содержать 10–20 символов: цифры, пробелы, скобки, тире, опционально "+"',
    })
    phone: string;

    @IsString()
    @MinLength(8, { message: 'Пароль должен быть не менее 8 символов' })
    @Matches(/^(?=.*[a-zA-Z])(?=.*\d).+$/, {
        message: 'Пароль должен содержать хотя бы одну букву и одну цифру',
    })
    password: string;
}
