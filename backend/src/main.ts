import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('json', { limit: '500kb' }); // room for the UPI QR picture in Admin > Settings
  app.setGlobalPrefix('api');

  // Only our own frontend may call the API from a browser.
  // FRONTEND_URL can hold several comma-separated origins; during development any localhost port is allowed too.
  const allowed = (process.env.FRONTEND_URL || '').split(',').map((s) => s.trim()).filter(Boolean);
  const isDev = process.env.NODE_ENV !== 'production';
  app.enableCors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // same-origin, curl, server-to-server
      if (allowed.includes(origin) || (isDev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) return cb(null, true);
      return cb(null, false);
    },
  });

  const server = app.getHttpAdapter().getInstance();
  server.disable('x-powered-by');
  // Hosted behind a proxy: use the visitor's address, not the proxy's, for the rate limits.
  if (!isDev) server.set('trust proxy', 1);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(process.env.PORT || 4000);
}
bootstrap();
