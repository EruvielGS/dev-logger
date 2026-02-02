import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from './modules/common/common.module';
import { HealthModule } from './modules/health/health.module';
import { DatabaseModule } from './modules/database/database.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { DevelopersModule } from './modules/developers/developers.module';
import { ConfigurationModule } from './modules/configuration/configuration.module';
import { GitModule } from './modules/git/git.module';
import { AIModule } from './modules/ai/ai.module';
import { BitacorasModule } from './modules/bitacoras/bitacoras.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { configValidationSchema } from './config/config.validation';

@Module({
  imports: [
    // Configuration module with validation
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validationSchema: configValidationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),

    // Database module
    DatabaseModule,

    // Common utilities module
    CommonModule,

    // Health check module
    HealthModule,

    // Projects module
    ProjectsModule,

    // Developers module
    DevelopersModule,

    // Configuration module
    ConfigurationModule,

    // Git module
    GitModule,

    // AI module
    AIModule,

    // Bitacoras module
    BitacorasModule,

    // Dashboard module
    DashboardModule,

    // Future modules will be added here
    // TimesheetsModule,
  ],
})
export class AppModule {}
