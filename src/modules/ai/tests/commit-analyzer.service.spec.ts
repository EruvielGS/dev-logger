import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { GeminiService } from '../services/gemini.service';
import { CommitAnalyzerService } from '../services/commit-analyzer.service';
import { AICacheService } from '../services/ai-cache.service';
import { CostTrackingService } from '../services/cost-tracking.service';
import { GitCommitInfo } from '../../git/services/local-git.service';
import { ActivityType, ConfidenceLevel } from '../interfaces';

describe('CommitAnalyzerService', () => {
  let service: CommitAnalyzerService;
  let geminiService: GeminiService;
  let cacheService: AICacheService;
  let costTracking: CostTrackingService;

  const mockCommit: GitCommitInfo = {
    hash: 'abc123def456',
    message: 'feat: Add user authentication',
    author: 'John Doe',
    email: 'john@example.com',
    date: new Date('2024-01-15T10:30:00Z'),
    filesChanged: 5,
    linesAdded: 150,
    linesDeleted: 20,
    files: [
      { file: 'src/auth/auth.service.ts', type: 'BACKEND', insertions: 80, deletions: 5 },
      { file: 'src/auth/auth.controller.ts', type: 'BACKEND', insertions: 40, deletions: 10 },
      { file: 'src/auth/auth.module.ts', type: 'BACKEND', insertions: 20, deletions: 0 },
      { file: 'test/auth.spec.ts', type: 'TEST', insertions: 60, deletions: 5 },
      { file: 'README.md', type: 'DOCS', insertions: 10, deletions: 0 },
    ],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommitAnalyzerService,
        {
          provide: GeminiService,
          useValue: {
            generateStructuredOutput: jest.fn(),
            countTokens: jest.fn().mockResolvedValue(100),
            getModelName: jest.fn().mockReturnValue('gemini-1.5-flash'),
          },
        },
        {
          provide: AICacheService,
          useValue: {
            get: jest.fn().mockResolvedValue(null),
            set: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: CostTrackingService,
          useValue: {
            trackUsage: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(true),
          },
        },
      ],
    }).compile();

    service = module.get<CommitAnalyzerService>(CommitAnalyzerService);
    geminiService = module.get<GeminiService>(GeminiService);
    cacheService = module.get<AICacheService>(AICacheService);
    costTracking = module.get<CostTrackingService>(CostTrackingService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('analyzeCommit', () => {
    it('should analyze a commit successfully', async () => {
      const mockAIResponse = {
        activityDescription: 'Implemented user authentication system',
        activityType: 'backend',
        notes: 'Added JWT-based authentication with role-based access control',
        estimatedHours: 3.5,
        confidence: 'high',
        tags: ['authentication', 'security', 'backend'],
      };

      jest.spyOn(geminiService, 'generateStructuredOutput').mockResolvedValue(mockAIResponse);

      const result = await service.analyzeCommit(mockCommit);

      expect(result).toMatchObject({
        activityDescription: 'Implemented user authentication system',
        activityType: ActivityType.BACKEND,
        estimatedHours: 3.5,
        confidence: ConfidenceLevel.HIGH,
        tags: ['authentication', 'security', 'backend'],
      });

      expect(result.metadata).toBeDefined();
      expect(result.metadata.filesAnalyzed).toBe(5);
      expect(result.metadata.linesChanged).toBe(170);
      expect(result.metadata.aiModel).toBe('gemini-1.5-flash');
      expect(result.metadata.processingTime).toBeGreaterThanOrEqual(0);

      expect(cacheService.set).toHaveBeenCalled();
      expect(costTracking.trackUsage).toHaveBeenCalledWith('gemini-1.5-flash', 100, 100);
    });

    it('should use cached result when available', async () => {
      const cachedAnalysis = {
        activityDescription: 'Cached analysis',
        activityType: ActivityType.BACKEND,
        notes: '',
        estimatedHours: 2.0,
        confidence: ConfidenceLevel.HIGH,
        tags: [],
        metadata: {
          filesAnalyzed: 5,
          linesChanged: 170,
          aiModel: 'gemini-1.5-flash',
          processingTime: 100,
        },
      };

      jest.spyOn(cacheService, 'get').mockResolvedValue(cachedAnalysis);

      const result = await service.analyzeCommit(mockCommit);

      expect(result).toEqual(cachedAnalysis);
      expect(geminiService.generateStructuredOutput).not.toHaveBeenCalled();
    });

    it('should return fallback analysis when AI fails', async () => {
      jest.spyOn(geminiService, 'generateStructuredOutput').mockRejectedValue(new Error('AI error'));

      const result = await service.analyzeCommit(mockCommit);

      expect(result.activityType).toBe(ActivityType.BACKEND);
      expect(result.confidence).toBe(ConfidenceLevel.LOW);
      expect(result.metadata.aiModel).toBe('fallback');
      expect(result.notes).toContain('Automated analysis');
    });

    it('should validate and cap estimated hours', async () => {
      const mockAIResponse = {
        activityDescription: 'Large refactoring',
        activityType: 'refactoring',
        notes: '',
        estimatedHours: 20, // Exceeds cap
        confidence: 'medium',
        tags: [],
      };

      jest.spyOn(geminiService, 'generateStructuredOutput').mockResolvedValue(mockAIResponse);

      const result = await service.analyzeCommit(mockCommit);

      expect(result.estimatedHours).toBe(8.0); // Capped at 8 hours
    });
  });

  describe('batchAnalyze', () => {
    it('should analyze multiple commits', async () => {
      const commits = [mockCommit, { ...mockCommit, hash: 'def456' }];
      
      const mockAIResponse = {
        activityDescription: 'Backend development',
        activityType: 'backend',
        notes: '',
        estimatedHours: 2.0,
        confidence: 'high',
        tags: [],
      };

      jest.spyOn(geminiService, 'generateStructuredOutput').mockResolvedValue(mockAIResponse);

      const results = await service.batchAnalyze(commits);

      expect(results).toHaveLength(2);
      expect(results[0].activityType).toBe(ActivityType.BACKEND);
      expect(results[1].activityType).toBe(ActivityType.BACKEND);
    });
  });
});
