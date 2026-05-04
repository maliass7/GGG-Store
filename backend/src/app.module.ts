import { MailerModule } from '@nestjs-modules/mailer';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AdminAnalyticsModule } from './admin-analytics/admin-analytics.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AttributesModule } from './attributes/attributes.module';
import { AuthModule } from './auth/auth.module';
import { BannersModule } from './banners/banners.module';
import { CartModule } from './cart/cart.module';
import { CategoriesModule } from './categories/categories.module';
import { FavoritesModule } from './favorites/favorites.module';
import { FilesModule } from './files/files.module';
import { InventoryModule } from './inventory/inventory.module';
import { EmployeesModule } from './employees/employees.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PosModule } from './pos/pos.module';
import { SettingsModule } from './settings/settings.module';
import { MessagesModule } from './messages/messages.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews.module';
import { SupportModule } from './support/support.module';
import { UsersModule } from './users/users.module';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Глобальный модуль почты — асинхронная настройка через ConfigService
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.get('smtp.host') || process.env.SMTP_HOST,
          port: config.get('smtp.port') || Number(process.env.SMTP_PORT),
          secure: Number(config.get('smtp.port') || process.env.SMTP_PORT) === 465,
          auth: {
            user: config.get('smtp.user') || process.env.SMTP_USER,
            pass: config.get('smtp.pass') || process.env.SMTP_PASS,
          },
          tls: {
            rejectUnauthorized: false,
          },
          connectionTimeout: 10000, // 10 секунд
          greetingTimeout: 10000,
        },
        defaults: {
          from: config.get('smtp.from') || process.env.SMTP_FROM,
        },
      }),
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    ProductsModule,
    CategoriesModule,
    AttributesModule,
    CartModule,
    OrdersModule,
    FilesModule,
    ReviewsModule,
    MessagesModule,
    FavoritesModule,
    PaymentsModule,
    BannersModule,
    AdminAnalyticsModule,
    InventoryModule,
    EmployeesModule,
    AnalyticsModule,
    PosModule,
    SettingsModule,
    SupportModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
