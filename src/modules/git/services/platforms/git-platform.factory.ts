import { Injectable, BadRequestException } from '@nestjs/common';
import {
  IGitPlatform,
  PlatformConfig,
  GitPlatformType,
} from '../../interfaces';
import { GitLabService } from './gitlab.service';
import { GitHubService } from './github.service';
import { BitbucketService } from './bitbucket.service';
import { LoggerService } from '../../../common/services/logger.service';

/**
 * Factory for creating Git platform service instances
 */
@Injectable()
export class GitPlatformFactory {
  constructor(
    private readonly logger: LoggerService,
    private readonly gitLabService: GitLabService,
    private readonly gitHubService: GitHubService,
    private readonly bitbucketService: BitbucketService,
  ) {
    this.logger.setContext(GitPlatformFactory.name);
  }

  /**
   * Create a Git platform service instance
   */
  create(config: PlatformConfig): IGitPlatform {
    this.logger.log(`Creating Git platform service: ${config.type}`);

    switch (config.type) {
      case GitPlatformType.GITLAB:
        return this.createGitLabService(config);
      
      case GitPlatformType.GITHUB:
        return this.createGitHubService(config);
      
      case GitPlatformType.BITBUCKET:
        return this.createBitbucketService(config);
      
      case GitPlatformType.LOCAL:
        throw new BadRequestException(
          'Local repositories should use LocalGitService directly',
        );
      
      default:
        throw new BadRequestException(
          `Unknown Git platform type: ${config.type}`,
        );
    }
  }

  /**
   * Create GitLab service with config
   */
  private createGitLabService(config: PlatformConfig): IGitPlatform {
    // Create a new instance with configuration
    // Note: In a real implementation, we might use a service registry
    // For now, we'll configure the existing singleton
    this.gitLabService.configure(config);
    return this.gitLabService;
  }

  /**
   * Create GitHub service with config
   */
  private createGitHubService(config: PlatformConfig): IGitPlatform {
    this.gitHubService.configure(config);
    return this.gitHubService;
  }

  /**
   * Create Bitbucket service with config
   */
  private createBitbucketService(config: PlatformConfig): IGitPlatform {
    this.bitbucketService.configure(config);
    return this.bitbucketService;
  }

  /**
   * Check if platform type is supported
   */
  isSupported(type: GitPlatformType): boolean {
    return [
      GitPlatformType.GITLAB,
      GitPlatformType.GITHUB,
      GitPlatformType.BITBUCKET,
    ].includes(type);
  }

  /**
   * Get list of supported platforms
   */
  getSupportedPlatforms(): GitPlatformType[] {
    return [
      GitPlatformType.GITLAB,
      GitPlatformType.GITHUB,
      GitPlatformType.BITBUCKET,
    ];
  }
}
