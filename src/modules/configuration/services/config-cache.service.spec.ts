import { Test, TestingModule } from '@nestjs/testing';
import { ConfigCacheService } from './config-cache.service';
import { LoggerService } from '../../common/services/logger.service';

describe('ConfigCacheService', () => {
  let service: ConfigCacheService;
  let loggerService: LoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConfigCacheService,
        {
          provide: LoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            debug: jest.fn(),
            error: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ConfigCacheService>(ConfigCacheService);
    loggerService = module.get<LoggerService>(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('set and get', () => {
    it('should store and retrieve values', () => {
      service.set('test-key', 'test-value');
      const result = service.get('test-key');
      expect(result).toBe('test-value');
    });

    it('should return undefined for non-existent keys', () => {
      const result = service.get('non-existent');
      expect(result).toBeUndefined();
    });

    it('should handle different data types', () => {
      service.set('string', 'value');
      service.set('number', 42);
      service.set('object', { foo: 'bar' });
      service.set('array', [1, 2, 3]);

      expect(service.get('string')).toBe('value');
      expect(service.get('number')).toBe(42);
      expect(service.get('object')).toEqual({ foo: 'bar' });
      expect(service.get('array')).toEqual([1, 2, 3]);
    });
  });

  describe('TTL and expiration', () => {
    it('should expire entries after TTL', async () => {
      service.set('expire-key', 'expire-value', 100); // 100ms TTL

      // Should exist immediately
      expect(service.get('expire-key')).toBe('expire-value');

      // Wait for expiration
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Should be expired
      expect(service.get('expire-key')).toBeUndefined();
    });

    it('should not expire entries before TTL', async () => {
      service.set('valid-key', 'valid-value', 500); // 500ms TTL

      await new Promise((resolve) => setTimeout(resolve, 100));

      // Should still exist
      expect(service.get('valid-key')).toBe('valid-value');
    });
  });

  describe('delete', () => {
    it('should delete existing entries', () => {
      service.set('delete-key', 'delete-value');
      expect(service.has('delete-key')).toBe(true);

      const deleted = service.delete('delete-key');
      expect(deleted).toBe(true);
      expect(service.has('delete-key')).toBe(false);
    });

    it('should return false for non-existent keys', () => {
      const deleted = service.delete('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('clear', () => {
    it('should clear all entries', () => {
      service.set('key1', 'value1');
      service.set('key2', 'value2');
      service.set('key3', 'value3');

      service.clear();

      expect(service.get('key1')).toBeUndefined();
      expect(service.get('key2')).toBeUndefined();
      expect(service.get('key3')).toBeUndefined();
    });
  });

  describe('has', () => {
    it('should return true for existing keys', () => {
      service.set('existing', 'value');
      expect(service.has('existing')).toBe(true);
    });

    it('should return false for non-existent keys', () => {
      expect(service.has('non-existent')).toBe(false);
    });

    it('should return false for expired keys', async () => {
      service.set('expire', 'value', 100);
      expect(service.has('expire')).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(service.has('expire')).toBe(false);
    });
  });

  describe('getOrSet', () => {
    it('should return cached value if exists', async () => {
      service.set('cached', 'cached-value');

      const factory = jest.fn().mockResolvedValue('new-value');
      const result = await service.getOrSet('cached', factory);

      expect(result).toBe('cached-value');
      expect(factory).not.toHaveBeenCalled();
    });

    it('should compute and cache value if not exists', async () => {
      const factory = jest.fn().mockResolvedValue('computed-value');
      const result = await service.getOrSet('new-key', factory);

      expect(result).toBe('computed-value');
      expect(factory).toHaveBeenCalled();
      expect(service.get('new-key')).toBe('computed-value');
    });

    it('should handle async factory functions', async () => {
      const factory = async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return 'async-value';
      };

      const result = await service.getOrSet('async-key', factory);
      expect(result).toBe('async-value');
    });
  });

  describe('getStats', () => {
    it('should return cache statistics', () => {
      service.set('key1', 'value1', 1000);
      service.set('key2', 'value2', 2000);

      const stats = service.getStats();

      expect(stats.size).toBe(2);
      expect(stats.entries).toHaveLength(2);
      expect(stats.entries[0].key).toBeDefined();
      expect(stats.entries[0].expiresIn).toBeGreaterThan(0);
    });
  });

  describe('setDefaultTTL', () => {
    it('should update default TTL', () => {
      service.setDefaultTTL(10000);
      service.set('key', 'value'); // Should use new default TTL

      const stats = service.getStats();
      expect(stats.entries[0].expiresIn).toBeGreaterThan(9000);
    });
  });
});
