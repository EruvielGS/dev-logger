import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { ConfigurationController } from './configuration.controller';
import { 
  YamlParserService, 
  ConfigLoaderService,
  ConfigCacheService,
  ConfigSchemaValidator,
} from './services';
import { Project } from '../projects/entities/project.entity';
import { Developer, GitIdentity } from '../developers/entities';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Project, Developer, GitIdentity]),
    MulterModule.register({
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB max
      },
    }),
    CommonModule,
  ],
  controllers: [ConfigurationController],
  providers: [
    YamlParserService, 
    ConfigLoaderService,
    ConfigCacheService,
    ConfigSchemaValidator,
  ],
  exports: [
    YamlParserService, 
    ConfigLoaderService,
    ConfigCacheService,
    ConfigSchemaValidator,
  ],
})
export class ConfigurationModule {}
