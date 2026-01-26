import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LoggerService } from '../../common/services/logger.service';
import { YamlConfigDto, YamlProjectDto, YamlDeveloperDto } from '../dto';
import { Project } from '../../projects/entities/project.entity';
import { Developer, GitIdentity } from '../../developers/entities';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../../common/enums';

/**
 * Service for loading configuration from YAML into database
 */
@Injectable()
export class ConfigLoaderService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(Developer)
    private readonly developerRepository: Repository<Developer>,
    @InjectRepository(GitIdentity)
    private readonly gitIdentityRepository: Repository<GitIdentity>,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext(ConfigLoaderService.name);
  }

  /**
   * Load configuration from YAML into database
   * Clears existing data and loads fresh configuration
   */
  async loadConfiguration(config: YamlConfigDto): Promise<void> {
    this.logger.log('Loading configuration into database');

    try {
      // Clear existing data
      await this.clearDatabase();

      // Load projects
      await this.loadProjects(config.projects);

      // Load developers
      await this.loadDevelopers(config.developers);

      this.logger.log('Configuration loaded successfully');
    } catch (error) {
      this.logger.error(`Failed to load configuration: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Export current database configuration to YAML format
   */
  async exportConfiguration(): Promise<YamlConfigDto> {
    this.logger.log('Exporting database configuration to YAML format');

    try {
      const projects = await this.projectRepository.find();
      const developers = await this.developerRepository.find();

      const config: YamlConfigDto = {
        projects: projects.map((project) => ({
          name: project.name,
          type: project.type,
          repository: project.repository,
          platform: project.type, // type is actually the platform
          visibility: project.visibility,
          squad: project.squad,
          accessToken: project.accessToken,
          aiContext: project.aiContext,
          defaultType: project.defaultType,
        })),
        developers: developers.map((developer) => ({
          name: developer.name,
          email: developer.email,
          squad: developer.squad,
          calendarId: developer.calendarId,
          gitIdentities: developer.gitIdentities.map((identity) => ({
            email: identity.email,
            name: identity.name,
          })),
        })),
      };

      this.logger.log('Configuration exported successfully');
      return config;
    } catch (error) {
      this.logger.error(`Failed to export configuration: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Clear all data from database
   */
  private async clearDatabase(): Promise<void> {
    this.logger.log('Clearing database');
    await this.gitIdentityRepository.delete({});
    await this.developerRepository.delete({});
    await this.projectRepository.delete({});
    this.logger.log('Database cleared');
  }

  /**
   * Load projects into database
   */
  private async loadProjects(projects: YamlProjectDto[]): Promise<void> {
    this.logger.log(`Loading ${projects.length} projects`);

    for (const projectDto of projects) {
      const project = this.projectRepository.create({
        name: projectDto.name,
        type: this.mapPlatform(projectDto.platform || projectDto.type),
        repository: projectDto.repository,
        visibility: this.mapVisibility(projectDto.visibility),
        squad: projectDto.squad,
        accessToken: projectDto.accessToken,
        aiContext: projectDto.aiContext,
        defaultType: this.mapActivityType(projectDto.defaultType),
      });

      await this.projectRepository.save(project);
      this.logger.log(`Project loaded: ${project.name}`);
    }
  }

  /**
   * Load developers into database
   */
  private async loadDevelopers(developers: YamlDeveloperDto[]): Promise<void> {
    this.logger.log(`Loading ${developers.length} developers`);

    for (const developerDto of developers) {
      const developer = this.developerRepository.create({
        name: developerDto.name,
        email: developerDto.email,
        squad: developerDto.squad,
        calendarId: developerDto.calendarId,
        gitIdentities: developerDto.gitIdentities.map((identity) =>
          this.gitIdentityRepository.create({
            email: identity.email,
            name: identity.name,
          }),
        ),
      });

      await this.developerRepository.save(developer);
      this.logger.log(`Developer loaded: ${developer.name}`);
    }
  }

  /**
   * Map string to GitPlatform enum
   */
  private mapPlatform(platform?: string): GitPlatform {
    if (!platform) return GitPlatform.GITHUB;

    const platformMap: Record<string, GitPlatform> = {
      github: GitPlatform.GITHUB,
      gitlab: GitPlatform.GITLAB,
      bitbucket: GitPlatform.BITBUCKET,
      local: GitPlatform.LOCAL,
    };

    return platformMap[platform.toLowerCase()] || GitPlatform.GITHUB;
  }

  /**
   * Map string to RepositoryVisibility enum
   */
  private mapVisibility(visibility?: string): RepositoryVisibility {
    if (!visibility) return RepositoryVisibility.PRIVATE;

    const visibilityMap: Record<string, RepositoryVisibility> = {
      public: RepositoryVisibility.PUBLIC,
      private: RepositoryVisibility.PRIVATE,
      local: RepositoryVisibility.LOCAL,
    };

    return visibilityMap[visibility.toLowerCase()] || RepositoryVisibility.PRIVATE;
  }

  /**
   * Map string to ActivityType enum
   */
  private mapActivityType(activityType?: string): ActivityType {
    if (!activityType) return ActivityType.BACKEND;

    const activityMap: Record<string, ActivityType> = {
      backend: ActivityType.BACKEND,
      development: ActivityType.BACKEND,
      frontend: ActivityType.FRONTEND,
      devops: ActivityType.DEVOPS,
      bug: ActivityType.BUGFIX,
      bugfix: ActivityType.BUGFIX,
      refactor: ActivityType.REFACTORING,
      refactoring: ActivityType.REFACTORING,
      test: ActivityType.TESTING,
      testing: ActivityType.TESTING,
      documentation: ActivityType.DOCUMENTATION,
      docs: ActivityType.DOCUMENTATION,
      review: ActivityType.CODE_REVIEW,
      codereview: ActivityType.CODE_REVIEW,
      meeting: ActivityType.MEETING,
      research: ActivityType.RESEARCH,
      other: ActivityType.OTHER,
    };

    return activityMap[activityType.toLowerCase()] || ActivityType.BACKEND;
  }
}
