import { Test, TestingModule } from '@nestjs/testing';
import { BitacoraGeneratorService } from '../services/bitacora-generator.service';
import { BitacoraService } from '../services/bitacora.service';
import { GitService } from '../../git/git.service';
import { DevelopersService } from '../../developers/developers.service';
import { ProjectsService } from '../../projects/projects.service';
import { CommitAnalyzerService } from '../../ai/services/commit-analyzer.service';
import { ActivityGeneratorService } from '../../ai/services/activity-generator.service';
import { AIFallbackService } from '../../ai/services/ai-fallback.service';
import { ActivityClassifierService } from '../../ai/services/activity-classifier.service';
import { AICacheService } from '../../ai/services/ai-cache.service';
import { NotFoundException } from '@nestjs/common';
import { ActivityType, ConfidenceLevel } from '../../ai/interfaces';

describe('BitacoraGeneratorService', () => {
  let service: BitacoraGeneratorService;
  let bitacoraService: BitacoraService;
  let gitService: GitService;
  let developersService: DevelopersService;
  let projectsService: ProjectsService;
  let commitAnalyzerService: CommitAnalyzerService;
  let activityGeneratorService: ActivityGeneratorService;

  const mockDeveloper = {
    id: 'dev-123',
    name: 'John Doe',
    email: 'john@example.com',
    gitIdentities: [
      { type: 'email', value: 'john@example.com' },
      { type: 'email', value: 'john.doe@company.com' },
      { type: 'name', value: 'John Doe' },
      { type: 'name', value: 'John' },
    ],
  };

  const mockProject = {
    id: 'proj-123',
    name: 'Test Project',
    repository: 'https://github.com/test/repo',
    localPath: '/path/to/repo',
  };

  const mockCommit = {
    id: 'commit-1',
    hash: 'abc123',
    message: 'feat: Add authentication',
    authorName: 'John Doe',
    authorEmail: 'john@example.com',
    date: new Date('2026-01-20'),
    filesChanged: 5,
    insertions: 150,
    deletions: 20,
    files: [{ type: 'BACKEND' }],
    project: mockProject,
  };

  const mockAnalyzedCommit = {
    hash: 'abc123',
    message: 'feat: Add authentication',
    author: 'John Doe',
    date: new Date('2026-01-20'),
    filesChanged: 5,
    insertions: 150,
    deletions: 20,
    type: ActivityType.BACKEND,
    description: 'Implemented JWT authentication',
    confidence: ConfidenceLevel.HIGH,
    estimatedHours: 3.5,
    tags: ['auth', 'security'],
  };

  const mockActivity = {
    type: ActivityType.BACKEND,
    description: 'Implemented JWT authentication',
    date: new Date('2026-01-20'),
    hours: 3.5,
    confidence: ConfidenceLevel.HIGH,
    commits: ['abc123'],
    tags: ['auth', 'security'],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BitacoraGeneratorService,
        {
          provide: BitacoraService,
          useValue: {
            createBulk: jest.fn(),
          },
        },
        {
          provide: GitService,
          useValue: {
            analyzeRepository: jest.fn(),
            findByProject: jest.fn(),
          },
        },
        {
          provide: DevelopersService,
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: ProjectsService,
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: CommitAnalyzerService,
          useValue: {
            batchAnalyze: jest.fn(),
          },
        },
        {
          provide: ActivityGeneratorService,
          useValue: {
            generateActivities: jest.fn(),
          },
        },
        {
          provide: AIFallbackService,
          useValue: {
            isAvailable: jest.fn().mockReturnValue(true),
          },
        },
        {
          provide: ActivityClassifierService,
          useValue: {
            classify: jest.fn(),
          },
        },
        {
          provide: AICacheService,
          useValue: {
            invalidate: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<BitacoraGeneratorService>(BitacoraGeneratorService);
    bitacoraService = module.get<BitacoraService>(BitacoraService);
    gitService = module.get<GitService>(GitService);
    developersService = module.get<DevelopersService>(DevelopersService);
    projectsService = module.get<ProjectsService>(ProjectsService);
    commitAnalyzerService = module.get<CommitAnalyzerService>(CommitAnalyzerService);
    activityGeneratorService = module.get<ActivityGeneratorService>(ActivityGeneratorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generate', () => {
    const generateDto = {
      developerId: 'dev-123',
      projectId: 'proj-123',
      startDate: new Date('2026-01-20'),
      endDate: new Date('2026-01-25'),
      useAI: true,
      branch: 'main',
    };

    it('should throw NotFoundException if project not found', async () => {
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(null as any);

      await expect(service.generate(generateDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if developer not found', async () => {
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(developersService, 'findOne').mockResolvedValue(null as any);

      await expect(service.generate(generateDto)).rejects.toThrow(NotFoundException);
    });

    it('should generate activities using AI when useAI is true', async () => {
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(gitService, 'analyzeRepository').mockResolvedValue({} as any);
      jest.spyOn(gitService, 'findByProject').mockResolvedValue([mockCommit] as any);
      jest.spyOn(commitAnalyzerService, 'batchAnalyze').mockResolvedValue([mockAnalyzedCommit] as any);
      jest.spyOn(activityGeneratorService, 'generateActivities').mockResolvedValue([mockActivity] as any);
      jest.spyOn(bitacoraService, 'createBulk').mockResolvedValue([{ ...mockActivity, id: 'activity-1' }] as any);

      const result = await service.generate(generateDto);

      expect(gitService.analyzeRepository).toHaveBeenCalledWith(
        mockProject.id,
        generateDto.startDate,
        generateDto.endDate,
      );
      expect(commitAnalyzerService.batchAnalyze).toHaveBeenCalled();
      expect(activityGeneratorService.generateActivities).toHaveBeenCalled();
      expect(bitacoraService.createBulk).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('activity-1');
    });

    it('should use fallback when useAI is false', async () => {
      const dtoWithoutAI = { ...generateDto, useAI: false };

      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(gitService, 'analyzeRepository').mockResolvedValue({} as any);
      jest.spyOn(gitService, 'findByProject').mockResolvedValue([mockCommit] as any);
      jest.spyOn(bitacoraService, 'createBulk').mockResolvedValue([{ ...mockActivity, id: 'activity-2' }] as any);

      const result = await service.generate(dtoWithoutAI);

      expect(commitAnalyzerService.batchAnalyze).not.toHaveBeenCalled();
      expect(activityGeneratorService.generateActivities).not.toHaveBeenCalled();
      expect(bitacoraService.createBulk).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });

    it('should throw NotFoundException if no commits found for developer', async () => {
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(gitService, 'analyzeRepository').mockResolvedValue({} as any);
      jest.spyOn(gitService, 'findByProject').mockResolvedValue([
        { ...mockCommit, authorEmail: 'other@example.com', authorName: 'Other Name' },
      ] as any);

      await expect(service.generate(generateDto)).rejects.toThrow(NotFoundException);
    });

    it('should use fallback when AI fails', async () => {
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(gitService, 'analyzeRepository').mockResolvedValue({} as any);
      jest.spyOn(gitService, 'findByProject').mockResolvedValue([mockCommit] as any);
      jest.spyOn(commitAnalyzerService, 'batchAnalyze').mockRejectedValue(new Error('AI error'));
      jest.spyOn(bitacoraService, 'createBulk').mockResolvedValue([{ ...mockActivity, id: 'activity-3' }] as any);

      const result = await service.generate(generateDto);

      expect(result).toHaveLength(1);
      expect(bitacoraService.createBulk).toHaveBeenCalled();
    });
  });

  describe('filterCommitsByDeveloper', () => {
    it('should filter commits by email match', () => {
      const commits = [
        { hash: 'abc1', authorEmail: 'john@example.com', authorName: 'Other Name' },
        { hash: 'abc2', authorEmail: 'other@example.com', authorName: 'Other Name' },
      ];

      const filtered = service['filterCommitsByDeveloper'](commits as any, mockDeveloper as any);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].authorEmail).toBe('john@example.com');
    });

    it('should filter commits by name match (case insensitive)', () => {
      const commits = [
        { ...mockCommit, authorName: 'john doe', authorEmail: 'unknown@example.com' },
        { ...mockCommit, authorName: 'Jane Doe', authorEmail: 'jane@example.com' },
      ];

      const filtered = service['filterCommitsByDeveloper'](commits as any, mockDeveloper as any);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].authorName).toBe('john doe');
    });

    it('should match alternative git identities', () => {
      const commits = [
        { ...mockCommit, authorEmail: 'john.doe@company.com', authorName: 'John' },
      ];

      const filtered = service['filterCommitsByDeveloper'](commits as any, mockDeveloper as any);

      expect(filtered).toHaveLength(1);
    });
  });
});
