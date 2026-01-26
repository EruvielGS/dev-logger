import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CostTrackingService } from '../services/cost-tracking.service';

describe('CostTrackingService', () => {
  let service: CostTrackingService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CostTrackingService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'ai.costTracking.enabled') return true;
              if (key === 'ai.costTracking.alertThreshold') return 10.0;
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<CostTrackingService>(CostTrackingService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('trackUsage', () => {
    it('should track AI usage and calculate cost', () => {
      service.trackUsage('gemini-1.5-flash', 1_000_000, 500_000);

      const stats = service.getUsageStats('day');
      
      expect(stats.totalRequests).toBe(1);
      expect(stats.totalInputTokens).toBe(1_000_000);
      expect(stats.totalOutputTokens).toBe(500_000);
      
      // Cost: (1M / 1M) * $0.075 + (0.5M / 1M) * $0.30 = $0.075 + $0.15 = $0.225
      expect(stats.estimatedCost).toBeCloseTo(0.225, 3);
    });

    it('should use default pricing for unknown models', () => {
      service.trackUsage('unknown-model', 1_000_000, 1_000_000);

      const totalCost = service.getTotalCost();
      
      // Should use gemini-1.5-flash pricing as fallback
      // Cost: $0.075 + $0.30 = $0.375
      expect(totalCost).toBeCloseTo(0.375, 3);
    });

    it('should track multiple requests', () => {
      service.trackUsage('gemini-1.5-flash', 500_000, 250_000);
      service.trackUsage('gemini-1.5-flash', 500_000, 250_000);
      service.trackUsage('gemini-1.5-flash', 500_000, 250_000);

      const stats = service.getUsageStats('day');
      
      expect(stats.totalRequests).toBe(3);
      expect(stats.totalInputTokens).toBe(1_500_000);
      expect(stats.totalOutputTokens).toBe(750_000);
    });
  });

  describe('getUsageStats', () => {
    beforeEach(() => {
      service.reset();
      service.trackUsage('gemini-1.5-flash', 1_000_000, 500_000);
    });

    it('should get daily statistics', () => {
      const stats = service.getUsageStats('day');
      
      expect(stats.totalRequests).toBe(1);
      expect(stats.period.start).toBeInstanceOf(Date);
      expect(stats.period.end).toBeInstanceOf(Date);
    });

    it('should get weekly statistics', () => {
      const stats = service.getUsageStats('week');
      
      expect(stats.totalRequests).toBe(1);
    });

    it('should get monthly statistics', () => {
      const stats = service.getUsageStats('month');
      
      expect(stats.totalRequests).toBe(1);
    });
  });

  describe('reset', () => {
    it('should reset all statistics', () => {
      service.trackUsage('gemini-1.5-flash', 1_000_000, 500_000);
      
      expect(service.getTotalCost()).toBeGreaterThan(0);
      
      service.reset();
      
      expect(service.getTotalCost()).toBe(0);
      
      const stats = service.getUsageStats('day');
      expect(stats.totalRequests).toBe(0);
    });
  });

  describe('getTotalCost', () => {
    it('should calculate cumulative cost', () => {
      service.trackUsage('gemini-1.5-flash', 1_000_000, 500_000);
      service.trackUsage('gemini-1.5-flash', 2_000_000, 1_000_000);

      const totalCost = service.getTotalCost();
      
      // First: $0.075 + $0.15 = $0.225
      // Second: $0.15 + $0.30 = $0.45
      // Total: $0.675
      expect(totalCost).toBeCloseTo(0.675, 3);
    });
  });
});
