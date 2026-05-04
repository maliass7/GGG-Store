const nodemailer = require('nodemailer');
require('dotenv').config();

async function testMail() {
    console.log('🧪 Запуск теста отправки почты...');
    console.log('Host:', process.env.SMTP_HOST);
    console.log('Port:', process.env.SMTP_PORT);
    console.log('User:', process.env.SMTP_USER);

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT, 10),
        secure: process.env.SMTP_PORT == 465,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
        // Mail.ru часто требует эти настройки для стабильности
        tls: {
            rejectUnauthorized: false
        }
    });

    try {
        await transporter.verify();
        console.log('✅ Соединение с SMTP-сервером успешно установлено!');

        const info = await transporter.sendMail({
            from: process.env.SMTP_FROM,
            to: process.env.SMTP_USER, // отправим сами себе для теста
            subject: 'Проверка почты GGG Store',
            text: 'Если вы видите это письмо, значит настройки SMTP верны.',
        });

        console.log('🚀 Письмо успешно отправлено! ID:', info.messageId);
    } catch (error) {
        console.error('❌ Ошибка при отправке:', error.message);
        if (error.code === 'EAUTH') {
            console.error('👉 Проблема с авторизацией. Проверьте пароль внешнего приложения.');
        } else if (error.code === 'ESOCKET') {
            console.error('👉 Проблема с соединением. Возможно, порт 465 заблокирован провайдером.');
        }
    }
}

testMail();
