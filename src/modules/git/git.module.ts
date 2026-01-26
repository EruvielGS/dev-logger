import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GitService } from './git.service';
import { GitController } from './git.controller';
import { Commit } from './entities/commit.entity';
import { Project } from '../projects/entities/project.entity';
import { Developer, GitIdentity } from '../developers/entities';
import { LocalGitService, FileTypeAnalyzer, IdentityMatcherService } from './services';
import {
  GitLabService,
  GitHubService,
  BitbucketService,
  GitPlatformFactory,
} from './services/platforms';
import { CommonModule } from '../common/common.module';
import { ProjectsModule } from '../projects/projects.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Commit, Project, Developer, GitIdentity]),
    CommonModule,
    ProjectsModule,
  ],
  controllers: [GitController],
  providers: [
    GitService,
    LocalGitService,
    FileTypeAnalyzer,
    IdentityMatcherService,
    GitLabService,
    GitHubService,
    BitbucketService,
    GitPlatformFactory,
  ],
  exports: [
    GitService,
    LocalGitService,
    FileTypeAnalyzer,
    IdentityMatcherService,
    GitPlatformFactory,
  ],
})
export class GitModule {}
