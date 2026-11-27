import { RequestLoggingMiddleware } from '@kominal/common-nestjs';
import { MailerModule } from '@nestjs-modules/mailer';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { StatuspageModule } from './statuspage.module';

@Module({
  imports: [
    StatuspageModule,
    // Baseline per-IP rate limit; the API is public.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1_000 }]),
    MongooseModule.forRoot(process.env.MONGODB_CONNECTION_STRING ?? 'mongodb://localhost/statuspage'),
    // Without mail settings the transport only renders the message; MailService does not send in that case anyway.
    MailerModule.forRoot({ transport: process.env.MAIL_CONNECTION_STRING?.trim() ? process.env.MAIL_CONNECTION_STRING.trim() : { jsonTransport: true } }),
    ScheduleModule.forRoot(),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule implements NestModule {
  public configure(consumer: MiddlewareConsumer): void {
    // The container health check asks every 30 seconds.
    consumer.apply(RequestLoggingMiddleware).exclude('health').forRoutes('{*splat}');
  }
}
