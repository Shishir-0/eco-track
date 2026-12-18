import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.setGlobalPrefix('api/v1');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());

  const isProd = configService.get<string>('NODE_ENV') === 'production';
  const rawCorsOrigins =
    configService.get<string>('CORS_ORIGINS') ||
    configService.get<string>('WEB_URL') ||
    (isProd ? '' : 'http://localhost:3000');

  const corsOrigins = rawCorsOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (isProd && corsOrigins.length === 0) {
    throw new Error('CORS_ORIGINS or WEB_URL must be configured in production');
  }

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('EcoTrack API')
    .setDescription('Smart Plastic Consumption & Waste Management Platform REST API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(configService.get<string>('API_PORT') ?? 4000);
  await app.listen(port);
  logger.log(`EcoTrack API listening on http://localhost:${port}/api/v1`);
  logger.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
}

bootstrap();
