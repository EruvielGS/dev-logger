import { GitPlatformType } from './git-types.interface';

/**
 * Configuration for Git platform
 */
export interface PlatformConfig {
  type: GitPlatformType;
  accessToken?: string;
  baseUrl?: string; // For self-hosted instances
  rateLimit?: number;
}
