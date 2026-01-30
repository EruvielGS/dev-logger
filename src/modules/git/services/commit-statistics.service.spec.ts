import { Test, TestingModule } from '@nestjs/testing';
import { CommitStatisticsService } from './commit-statistics.service';
import { LoggerService } from '../../common/services/logger.service';
import { GitCommitInfo } from './local-git.service';

describe('CommitStatisticsService', () => {
  let service: CommitStatisticsService;

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommitStatisticsService,
        {
          provide: LoggerService,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<CommitStatisticsService>(CommitStatisticsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('computeCommitStatistics', () => {
    it('should compute basic statistics for a commit', () => {
      const commit: GitCommitInfo = {
        hash: 'abc123',
        author: 'John Doe',
        email: 'john@example.com',
        date: new Date('2026-01-26'),
        message: 'Test commit',
        filesChanged: 3,
        linesAdded: 100,
        linesDeleted: 50,
        files: [
          { file: 'src/test.ts', insertions: 50, deletions: 20 },
          { file: 'src/utils.ts', insertions: 30, deletions: 15 },
          { file: 'src/types.ts', insertions: 20, deletions: 15 },
        ],
      };

      const stats = service.computeCommitStatistics(commit);

      expect(stats.hash).toBe('abc123');
      expect(stats.linesAdded).toBe(100);
      expect(stats.linesDeleted).toBe(50);
      expect(stats.churn).toBe(150);
      expect(stats.netLines).toBe(50);
      expect(stats.filesChanged).toBe(3);
    });

    it('should calculate impact score', () => {
      const commit: GitCommitInfo = {
        hash: 'def456',
        author: 'Jane Smith',
        email: 'jane@example.com',
        date: new Date(),
        message: 'Large refactor',
        filesChanged: 10,
        linesAdded: 500,
        linesDeleted: 300,
        files: Array(10).fill({ file: 'test.ts', insertions: 50, deletions: 30 }),
      };

      const stats = service.computeCommitStatistics(commit);

      expect(stats.impactScore).toBeGreaterThan(0);
      expect(stats.filesChanged).toBe(10);
    });

    it('should compute file type breakdown', () => {
      const commit: GitCommitInfo = {
        hash: 'ghi789',
        author: 'Dev',
        email: 'dev@example.com',
        date: new Date(),
        message: 'Mixed changes',
        filesChanged: 4,
        linesAdded: 100,
        linesDeleted: 50,
        files: [
          { file: 'src/test.ts', insertions: 25, deletions: 10 },
          { file: 'src/app.ts', insertions: 25, deletions: 10 },
          { file: 'src/style.css', insertions: 25, deletions: 15 },
          { file: 'README.md', insertions: 25, deletions: 15 },
        ],
      };

      const stats = service.computeCommitStatistics(commit);

      expect(stats.fileTypeBreakdown.get('ts')).toBe(2);
      expect(stats.fileTypeBreakdown.get('css')).toBe(1);
      expect(stats.fileTypeBreakdown.get('md')).toBe(1);
    });
  });

  describe('computeAggregatedStatistics', () => {
    it('should aggregate statistics from multiple commits', () => {
      const commits: GitCommitInfo[] = [
        {
          hash: 'a1',
          author: 'Dev1',
          email: 'dev1@example.com',
          date: new Date('2026-01-25'),
          message: 'Commit 1',
          filesChanged: 2,
          linesAdded: 50,
          linesDeleted: 10,
          files: [{ file: 'test.ts', insertions: 50, deletions: 10 }],
        },
        {
          hash: 'a2',
          author: 'Dev2',
          email: 'dev2@example.com',
          date: new Date('2026-01-26'),
          message: 'Commit 2',
          filesChanged: 3,
          linesAdded: 100,
          linesDeleted: 20,
          files: [{ file: 'app.ts', insertions: 100, deletions: 20 }],
        },
      ];

      const stats = service.computeAggregatedStatistics(commits);

      expect(stats.totalCommits).toBe(2);
      expect(stats.totalFilesChanged).toBe(5);
      expect(stats.totalLinesAdded).toBe(150);
      expect(stats.totalLinesDeleted).toBe(30);
      expect(stats.totalChurn).toBe(180);
      expect(stats.avgChurnPerCommit).toBe(90);
    });

    it('should track author contributions', () => {
      const commits: GitCommitInfo[] = [
        {
          hash: 'b1',
          author: 'Dev1',
          email: 'dev1@example.com',
          date: new Date(),
          message: 'C1',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
        {
          hash: 'b2',
          author: 'Dev1',
          email: 'dev1@example.com',
          date: new Date(),
          message: 'C2',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
        {
          hash: 'b3',
          author: 'Dev2',
          email: 'dev2@example.com',
          date: new Date(),
          message: 'C3',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
      ];

      const stats = service.computeAggregatedStatistics(commits);

      expect(stats.authorContributions.get('Dev1')).toBe(2);
      expect(stats.authorContributions.get('Dev2')).toBe(1);
    });
  });

  describe('identifyHighChurnCommits', () => {
    it('should identify commits with high churn', () => {
      const commits: GitCommitInfo[] = [
        {
          hash: 'c1',
          author: 'Dev',
          email: 'dev@example.com',
          date: new Date(),
          message: 'Small change',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
        {
          hash: 'c2',
          author: 'Dev',
          email: 'dev@example.com',
          date: new Date(),
          message: 'Large refactor',
          filesChanged: 10,
          linesAdded: 600,
          linesDeleted: 400,
          files: [],
        },
      ];

      const highChurn = service.identifyHighChurnCommits(commits, 500);

      expect(highChurn).toHaveLength(1);
      expect(highChurn[0].commit.hash).toBe('c2');
      expect(highChurn[0].churn).toBe(1000);
    });
  });

  describe('computeVelocity', () => {
    it('should compute commit velocity', () => {
      const commits: GitCommitInfo[] = [
        {
          hash: 'd1',
          author: 'Dev',
          email: 'dev@example.com',
          date: new Date('2026-01-20'),
          message: 'C1',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
        {
          hash: 'd2',
          author: 'Dev',
          email: 'dev@example.com',
          date: new Date('2026-01-25'),
          message: 'C2',
          filesChanged: 1,
          linesAdded: 10,
          linesDeleted: 5,
          files: [],
        },
      ];

      const velocity = service.computeVelocity(commits);

      expect(velocity).toBeGreaterThan(0);
      expect(velocity).toBeLessThanOrEqual(2 / 5); // 2 commits over 5 days
    });

    it('should return 0 for empty commits array', () => {
      const velocity = service.computeVelocity([]);
      expect(velocity).toBe(0);
    });
  });
});
