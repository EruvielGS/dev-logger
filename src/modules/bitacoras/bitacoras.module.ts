import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BitacoraActivity } from './entities/bitacora-activity.entity';
import { BitacoraService } from './services/bitacora.service';
import { BitacoraGeneratorService } from './services/bitacora-generator.service';
import { BitacoraExportService } from './services/bitacora-export.service';
import { BitacoraController } from './controllers/bitacora.controller';
import { ProjectsModule } from '../projects/projects.module';
import { DevelopersModule } from '../developers/developers.module';
import { GitModule } from '../git/git.module';
import { AIModule } from '../ai/ai.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([BitacoraActivity]),
    ProjectsModule,
    DevelopersModule,
    GitModule,
    AIModule,
  ],
  controllers: [BitacoraController],
  providers: [BitacoraService, BitacoraGeneratorService, BitacoraExportService],
  exports: [BitacoraService, BitacoraGeneratorService, BitacoraExportService],
})
export class BitacorasModule {}
