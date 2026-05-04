import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Отбрасывает поля, которых нет в DTO
      forbidNonWhitelisted: true, // Бросает ошибку если есть лишние поля
      transform: true,       // Автоматически преобразует типы (string -> number)
    }),
  );

  // Swagger документация: http://localhost:3000/api/docs
  const config = new DocumentBuilder()
    .setTitle('Store API')
    .setDescription('Документация для фронтенда и десктоп-приложения')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 Server is running on: http://localhost:${port}/api/docs`);
}
bootstrap();
