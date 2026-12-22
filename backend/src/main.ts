import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import * as compression from 'compression';
import * as cookieParser from 'cookie-parser';
import { ReportingLogger } from './common/error-reporting/reporting-logger';
import { parseDsn, SentryReporter } from './common/error-reporting/sentry-reporter';
import { AppModule } from './app.module';
import * as dns from 'node:dns';

dns.setServers(['8.8.8.8', '1.1.1.1']);

function logMemory(label: string) {
  const { rss, heapTotal, heapUsed, external } = process.memoryUsage();

  console.log(`[MEMORY] ${label}`, {
    rss: `${Math.round(rss / 1024 / 1024)} MB`,
    heapTotal: `${Math.round(heapTotal / 1024 / 1024)} MB`,
    heapUsed: `${Math.round(heapUsed / 1024 / 1024)} MB`,
    external: `${Math.round(external / 1024 / 1024)} MB`,
  });
}

async function bootstrap() {
  logMemory('before NestFactory');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  logMemory('after NestFactory');

  const config = app.get(ConfigService);
  const sentry = parseDsn(config.get<string>('sentryDsn'));
  if (sentry) app.useLogger(new ReportingLogger(new SentryReporter(sentry)));

  app.set('trust proxy', config.get<number>('trustProxyHops') ?? 0);
  app.use(helmet());
  // Lists are JSON and shrink to about a tenth. Agents often have a weak signal.
  app.use(compression());
  app.use(cookieParser());
  app.enableCors({
    origin: config.get<string[]>('corsOrigins')?.length ? config.get<string[]>('corsOrigins') : true,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (config.get('nodeEnv') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('PurtiCylinder API')
      .setDescription('SaaS backend for cylinder distribution agencies')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  app.setGlobalPrefix('api');
  const port = config.get<number>('port') ?? 5000;
  await app.listen(port, '0.0.0.0');
  logMemory('after listen');

  console.log(`PurtiCylinder backend listening on port ${port}`);
}
bootstrap();
