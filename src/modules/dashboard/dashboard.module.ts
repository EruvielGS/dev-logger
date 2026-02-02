import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { BitacorasModule } from '../bitacoras/bitacoras.module';
import { DevelopersModule } from '../developers/developers.module';
import { ProjectsModule } from '../projects/projects.module';

@Module({
  imports: [BitacorasModule, DevelopersModule, ProjectsModule],
  controllers: [DashboardController],
})
export class DashboardModule {}
