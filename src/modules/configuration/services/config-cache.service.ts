import { Injectable } from '@nestjs/common';
import { LoggerService } from '../../common/services/logger.service';

/**
 * Cache entry with TTL
 */
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Configuration cache service
 * Provides in-memory caching with TTL for configuration data
 */
@Injectable()
export class ConfigCacheService {
  private cache = new Map<string, CacheEntry<any>>();
  private defaultTTL = 5 * 60 * 1000; // 5 minutes in milliseconds

  constructor(private readonly logger: LoggerService) {
    this.logger.setContext(ConfigCacheService.name);
    
    // Start cleanup interval
    this.startCleanupInterval();
  }

  /**
   * Get value from cache
   * Returns undefined if not found or expired
   */
  get<T>(key: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.logger.debug(`Cache miss: ${key}`);
      return undefined;
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.logger.debug(`Cache expired: ${key}`);
      this.cache.delete(key);
      return undefined;
    }

    this.logger.debug(`Cache hit: ${key}`);
    return entry.value as T;
  }

  /**
   * Set value in cache with optional TTL
   * @param key Cache key
   * @param value Value to cache
   * @param ttl Time to live in milliseconds (optional, uses default if not provided)
   */
  set<T>(key: string, value: T, ttl?: number): void {
    const timeToLive = ttl ?? this.defaultTTL;
    const expiresAt = Date.now() + timeToLive;

    this.cache.set(key, { value, expiresAt });
    this.logger.debug(`Cache set: ${key} (TTL: ${timeToLive}ms)`);
  }

  /**
   * Delete value from cache
   */
  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.logger.debug(`Cache deleted: ${key}`);
    }
    return deleted;
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.logger.log(`Cache cleared: ${size} entries removed`);
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    entries: Array<{ key: string; expiresIn: number }>;
  } {
    const now = Date.now();
    const entries = Array.from(this.cache.entries()).map(([key, entry]) => ({
      key,
      expiresIn: Math.max(0, entry.expiresAt - now),
    }));

    return {
      size: this.cache.size,
      entries,
    };
  }

  /**
   * Check if key exists in cache and is not expired
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) {
      return false;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Get or set pattern: retrieve from cache or compute and cache
   * @param key Cache key
   * @param factory Function to compute value if not in cache
   * @param ttl Optional TTL in milliseconds
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T> | T,
    ttl?: number,
  ): Promise<T> {
    // Try to get from cache
    const cached = this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    // Compute value
    this.logger.debug(`Computing value for cache key: ${key}`);
    const value = await factory();

    // Store in cache
    this.set(key, value, ttl);

    return value;
  }

  /**
   * Set default TTL for cache entries
   */
  setDefaultTTL(ttl: number): void {
    this.defaultTTL = ttl;
    this.logger.log(`Default TTL updated to ${ttl}ms`);
  }

  /**
   * Start periodic cleanup of expired entries
   */
  private startCleanupInterval(): void {
    // Clean up every minute
    setInterval(() => {
      this.cleanupExpired();
    }, 60 * 1000);
  }

  /**
   * Remove all expired entries from cache
   */
  private cleanupExpired(): void {
    const now = Date.now();
    let removedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      this.logger.debug(`Cleanup: removed ${removedCount} expired entries`);
    }
  }
}
