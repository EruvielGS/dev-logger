import { Test, TestingModule } from '@nestjs/testing';
import { ActivityClassifierService } from '../services/activity-classifier.service';
import { ActivityType } from '../interfaces/ai.interface';

describe('ActivityClassifierService', () => {
  let service: ActivityClassifierService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ActivityClassifierService],
    }).compile();

    service = module.get<ActivityClassifierService>(ActivityClassifierService);
  });

  afterEach(() => {
    service.clearHistory();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('classify', () => {
    it('should classify based on AI suggestion (highest weight)', () => {
      const result = service.classify({
        aiSuggestion: ActivityType.BACKEND,
      });

      expect(result.type).toBe(ActivityType.BACKEND);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.factors.ai).toBe(0.40);
    });

    it('should classify based on file patterns', () => {
      const result = service.classify({
        files: [
          'src/services/user.service.ts',
          'src/controllers/auth.controller.ts',
          'src/models/user.model.ts',
        ],
      });

      expect(result.type).toBe(ActivityType.BACKEND);
      expect(result.factors.files).toBe(0.30);
    });

    it('should classify test files as TESTING', () => {
      const result = service.classify({
        files: [
          'src/services/user.service.spec.ts',
          'src/controllers/auth.controller.test.ts',
          '__tests__/integration/api.test.ts',
        ],
        message: 'test: add unit tests for authentication',
      });

      expect(result.type).toBe(ActivityType.TESTING);
    });

    it('should classify based on commit message patterns', () => {
      const result = service.classify({
        message: 'fix: resolve bug in authentication flow',
      });

      expect(result.type).toBe(ActivityType.BUGFIX);
      expect(result.factors.patterns).toBe(0.20);
    });

    it('should classify documentation changes correctly', () => {
      const result = service.classify({
        message: 'docs: update API documentation',
        files: ['README.md', 'docs/api.md', 'CONTRIBUTING.md'],
      });

      expect(result.type).toBe(ActivityType.DOCUMENTATION);
    });

    it('should classify DevOps changes', () => {
      const result = service.classify({
        message: 'ci: update deployment pipeline',
        files: ['Dockerfile', '.github/workflows/deploy.yml'],
      });

      expect(result.type).toBe(ActivityType.DEVOPS);
    });

    it('should use multi-factor scoring for complex cases', () => {
      const result = service.classify({
        aiSuggestion: ActivityType.FEATURE,
        files: ['src/services/user.service.ts', 'src/services/auth.service.ts'],
        message: 'feat: add new user authentication system',
        developerId: 'dev-1',
        projectId: 'proj-1',
      });

      expect(result.type).toBe(ActivityType.FEATURE);
      expect(result.confidence).toBeGreaterThan(0.5);
      expect(result.factors.ai).toBeGreaterThan(0);
      expect(result.factors.files).toBeGreaterThan(0);
      expect(result.factors.patterns).toBeGreaterThan(0);
    });
  });

  describe('learnFromActivity', () => {
    it('should learn from classified activities', () => {
      service.learnFromActivity(
        ActivityType.BACKEND,
        'dev-1',
        'proj-1',
      );

      const patterns = service.getHistoricalPatterns('dev-1', 'proj-1');
      
      expect(patterns).toHaveLength(1);
      expect(patterns[0].activityType).toBe(ActivityType.BACKEND);
      expect(patterns[0].count).toBe(1);
    });

    it('should increment count for repeated patterns', () => {
      service.learnFromActivity(ActivityType.TESTING, 'dev-2', 'proj-2');
      service.learnFromActivity(ActivityType.TESTING, 'dev-2', 'proj-2');
      service.learnFromActivity(ActivityType.TESTING, 'dev-2', 'proj-2');

      const patterns = service.getHistoricalPatterns('dev-2', 'proj-2');
      
      expect(patterns).toHaveLength(1);
      expect(patterns[0].count).toBe(3);
    });

    it('should track multiple activity types for same developer/project', () => {
      service.learnFromActivity(ActivityType.BACKEND, 'dev-3', 'proj-3');
      service.learnFromActivity(ActivityType.TESTING, 'dev-3', 'proj-3');
      service.learnFromActivity(ActivityType.BUGFIX, 'dev-3', 'proj-3');

      const patterns = service.getHistoricalPatterns('dev-3', 'proj-3');
      
      expect(patterns).toHaveLength(3);
    });
  });

  describe('historical patterns influence', () => {
    it('should use historical data to influence classification', () => {
      // Learn that this developer does a lot of testing
      for (let i = 0; i < 10; i++) {
        service.learnFromActivity(ActivityType.TESTING, 'dev-4', 'proj-4');
      }

      // Classify ambiguous activity (should lean towards TESTING due to history)
      const result = service.classify({
        files: ['src/utils/helper.ts'], // Generic file
        developerId: 'dev-4',
        projectId: 'proj-4',
      });

      // History weight is 10%, but should still influence the decision
      expect(result.factors.history).toBe(0.10);
      
      const patterns = service.getHistoricalPatterns('dev-4', 'proj-4');
      expect(patterns[0].activityType).toBe(ActivityType.TESTING);
    });
  });

  describe('clearHistory', () => {
    it('should clear all historical patterns', () => {
      service.learnFromActivity(ActivityType.BACKEND, 'dev-5', 'proj-5');
      service.learnFromActivity(ActivityType.TESTING, 'dev-5', 'proj-5');

      service.clearHistory();

      const patterns = service.getHistoricalPatterns('dev-5', 'proj-5');
      expect(patterns).toHaveLength(0);
    });
  });

  describe('edge cases', () => {
    it('should handle empty input gracefully', () => {
      const result = service.classify({});

      expect(result.type).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0);
    });

    it('should handle unknown file types', () => {
      const result = service.classify({
        files: ['unknown.xyz', 'random.abc'],
      });

      expect(result.type).toBeDefined();
    });

    it('should handle non-matching message patterns', () => {
      const result = service.classify({
        message: 'random commit message with no keywords',
      });

      expect(result.type).toBeDefined();
    });
  });

  describe('confidence scoring', () => {
    it('should have high confidence with multiple strong signals', () => {
      const result = service.classify({
        aiSuggestion: ActivityType.BACKEND,
        files: ['src/app.ts', 'src/main.ts'],
        message: 'feat: implement new feature',
      });

      expect(result.confidence).toBeGreaterThanOrEqual(0.7);
    });

    it('should have lower confidence with weak or conflicting signals', () => {
      const result = service.classify({
        files: ['random.txt'],
        message: 'misc update',
      });

      expect(result.confidence).toBeLessThan(0.5);
    });
  });
});
