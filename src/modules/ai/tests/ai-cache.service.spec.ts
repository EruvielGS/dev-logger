import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AICacheService } from '../services/ai-cache.service';

describe('AICacheService', () => {
  let service: AICacheService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AICacheService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'ai.cache.enabled') return true;
              if (key === 'ai.cache.ttl') return 3600;
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AICacheService>(AICacheService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get and set', () => {
    it('should set and get values', async () => {
      const key = 'test-key';
      const value = { data: 'test-value' };

      await service.set(key, value);
      const result = await service.get(key);

      expect(result).toEqual(value);
    });

    it('should return null for non-existent keys', async () => {
      const result = await service.get('non-existent');
      expect(result).toBeNull();
    });

    it('should respect TTL', async () => {
      const key = 'ttl-test';
      const value = { data: 'expires-soon' };

      await service.set(key, value, 0.1); // 100ms TTL

      const immediate = await service.get(key);
      expect(immediate).toEqual(value);

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 150));

      const afterExpiry = await service.get(key);
      expect(afterExpiry).toBeNull();
    });
  });

  describe('invalidate', () => {
    it('should invalidate entries matching pattern', async () => {
      await service.set('user:1', { name: 'John' });
      await service.set('user:2', { name: 'Jane' });
      await service.set('post:1', { title: 'Post 1' });

      await service.invalidate('user:.*');

      expect(await service.get('user:1')).toBeNull();
      expect(await service.get('user:2')).toBeNull();
      expect(await service.get('post:1')).toEqual({ title: 'Post 1' });
    });
  });

  describe('clear', () => {
    it('should clear all cache', async () => {
      await service.set('key1', 'value1');
      await service.set('key2', 'value2');

      await service.clear();

      expect(await service.get('key1')).toBeNull();
      expect(await service.get('key2')).toBeNull();
      
      const stats = service.getStats();
      expect(stats.size).toBe(0);
    });
  });

  describe('getStats', () => {
    it('should track cache statistics', async () => {
      await service.set('key1', 'value1');
      
      await service.get('key1'); // Hit
      await service.get('key2'); // Miss
      await service.get('key1'); // Hit
      await service.get('key3'); // Miss

      const stats = service.getStats();
      
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(2);
      expect(stats.hitRate).toBe(0.5);
      expect(stats.size).toBe(1);
    });
  });
});
