import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Developer, GitIdentity } from '../../developers/entities';
import { LoggerService } from '../../common/services/logger.service';

/**
 * Cache entry for identity matching
 */
interface IdentityCacheEntry {
  email: string;
  developerId: string | null;
  timestamp: number;
}

/**
 * Service for matching Git commits with registered developers
 */
@Injectable()
export class IdentityMatcherService {
  private readonly cache: Map<string, IdentityCacheEntry> = new Map();
  private readonly CACHE_TTL = 1000 * 60 * 60; // 1 hour

  constructor(
    @InjectRepository(Developer)
    private readonly developerRepository: Repository<Developer>,
    @InjectRepository(GitIdentity)
    private readonly gitIdentityRepository: Repository<GitIdentity>,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext(IdentityMatcherService.name);
  }

  /**
   * Find developer by Git email or name
   */
  async findDeveloperByIdentity(
    email: string,
    name: string,
  ): Promise<Developer | null> {
    const normalizedEmail = this.normalizeEmail(email);

    // Check cache first
    const cached = this.getFromCache(normalizedEmail);
    if (cached !== undefined) {
      return cached;
    }

    this.logger.log(`Matching identity: ${email} (${name})`);

    try {
      // 1. Try exact email match on GitIdentity
      const gitIdentity = await this.gitIdentityRepository.findOne({
        where: { email: normalizedEmail },
        relations: ['developer'],
      });

      if (gitIdentity?.developer) {
        this.logger.log(`Matched by email: ${email} → ${gitIdentity.developer.name}`);
        this.addToCache(normalizedEmail, gitIdentity.developer);
        return gitIdentity.developer;
      }

      // 2. Try exact email match on Developer
      const developer = await this.developerRepository.findOne({
        where: { email: normalizedEmail },
      });

      if (developer) {
        this.logger.log(`Matched by developer email: ${email} → ${developer.name}`);
        this.addToCache(normalizedEmail, developer);
        return developer;
      }

      // 3. Try fuzzy name matching (as fallback)
      const normalizedName = this.normalizeName(name);
      const allDevelopers = await this.developerRepository.find({
        relations: ['gitIdentities'],
      });

      for (const dev of allDevelopers) {
        const devNameNormalized = this.normalizeName(dev.name);
        
        // Check developer name
        if (devNameNormalized === normalizedName) {
          this.logger.log(`Matched by name: ${name} → ${dev.name}`);
          this.addToCache(normalizedEmail, dev);
          return dev;
        }

        // Check git identity names
        for (const identity of dev.gitIdentities) {
          const identityNameNormalized = this.normalizeName(identity.name);
          if (identityNameNormalized === normalizedName) {
            this.logger.log(`Matched by identity name: ${name} → ${dev.name}`);
            this.addToCache(normalizedEmail, dev);
            return dev;
          }
        }
      }

      // No match found
      this.logger.warn(`No developer found for: ${email} (${name})`);
      this.addToCache(normalizedEmail, null);
      return null;
    } catch (error) {
      this.logger.error(`Error matching identity: ${error.message}`, error.stack);
      return null;
    }
  }

  /**
   * Normalize email for comparison
   */
  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  /**
   * Normalize name for comparison
   */
  private normalizeName(name: string): string {
    return name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' '); // Normalize whitespace
  }

  /**
   * Get developer from cache
   */
  private getFromCache(email: string): Developer | null | undefined {
    const entry = this.cache.get(email);
    if (!entry) return undefined;

    // Check if cache entry is still valid
    const now = Date.now();
    if (now - entry.timestamp > this.CACHE_TTL) {
      this.cache.delete(email);
      return undefined;
    }

    // Return cached developer (null if not found)
    if (entry.developerId === null) {
      return null;
    }

    // Note: We're returning null here as a simplification
    // In production, you might want to store the full developer object
    return undefined; // Force re-fetch to get updated data
  }

  /**
   * Add developer to cache
   */
  private addToCache(email: string, developer: Developer | null): void {
    this.cache.set(email, {
      email,
      developerId: developer?.id || null,
      timestamp: Date.now(),
    });
  }

  /**
   * Clear the identity matching cache
   */
  clearCache(): void {
    this.cache.clear();
    this.logger.log('Identity matcher cache cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; entries: number } {
    return {
      size: this.cache.size,
      entries: this.cache.size,
    };
  }
}
