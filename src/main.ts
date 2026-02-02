import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from './modules/common/services/logger.service';
import { HttpExceptionFilter } from './modules/common/filters/http-exception.filter';
import { ResponseInterceptor } from './modules/common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const configService = app.get(ConfigService);
  const loggerService = app.get(LoggerService);

  // Set custom logger
  app.useLogger(loggerService);

  // Global prefix
  const apiPrefix = configService.get<string>('API_PREFIX', 'api/v1');
  app.setGlobalPrefix(apiPrefix);

  // Enable CORS
  app.enableCors();

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter(loggerService));

  // Global response interceptor
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Swagger API documentation
  const config = new DocumentBuilder()
    .setTitle('DevLogger API')
    .setDescription('Automated development timesheet generation system API')
    .setVersion('1.0')
    .addTag('health', 'Health check endpoints')
    .addTag('projects', 'Project management endpoints')
    .addTag('developers', 'Developer management endpoints')
    .addTag('timesheets', 'Timesheet generation and management')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);

  loggerService.log(
    `DevLogger Backend API is running on: http://localhost:${port}/${apiPrefix}`,
    'Bootstrap',
  );
  loggerService.log(
    `Swagger documentation available at: http://localhost:${port}/api/docs`,
    'Bootstrap',
  );
  loggerService.log(
    `Swagger documentation JSON available at: http://localhost:${port}/api/docs-json`,
    'Bootstrap',
  );
}

bootstrap();
