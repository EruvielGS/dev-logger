import { Test, TestingModule } from '@nestjs/testing';
import { RepositoryScannerService } from './repository-scanner.service';
import { LoggerService } from '../../common/services/logger.service';
import * as fs from 'fs/promises';
import * as path from 'path';

// Mock fs module
jest.mock('fs/promises');

describe('RepositoryScannerService', () => {
  let service: RepositoryScannerService;

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RepositoryScannerService,
        {
          provide: LoggerService,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<RepositoryScannerService>(RepositoryScannerService);
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('isGitRepository', () => {
    it('should return true for valid Git repository', async () => {
      (fs.stat as jest.Mock).mockResolvedValue({ isDirectory: () => true });

      const result = await service.isGitRepository('/path/to/repo');

      expect(result).toBe(true);
    });

    it('should return false for non-Git directory', async () => {
      (fs.stat as jest.Mock).mockRejectedValue(new Error('ENOENT'));

      const result = await service.isGitRepository('/path/to/non-repo');

      expect(result).toBe(false);
    });

    it('should return false if .git is not a directory', async () => {
      (fs.stat as jest.Mock).mockResolvedValue({ isDirectory: () => false });

      const result = await service.isGitRepository('/path/to/invalid');

      expect(result).toBe(false);
    });
  });

  describe('getRepositoryInfo', () => {
    it('should return null for non-Git directory', async () => {
      (fs.stat as jest.Mock).mockRejectedValue(new Error('ENOENT'));

      const result = await service.getRepositoryInfo('/not/a/repo');

      expect(result).toBeNull();
    });

    it('should return basic info for Git repository without remote', async () => {
      (fs.stat as jest.Mock).mockResolvedValue({ isDirectory: () => true });
      (fs.readFile as jest.Mock)
        .mockRejectedValueOnce(new Error('No config'))
        .mockRejectedValueOnce(new Error('No HEAD'));

      const result = await service.getRepositoryInfo('/path/to/repo');

      expect(result).toBeDefined();
      expect(result?.isGitRepository).toBe(true);
      expect(result?.hasRemote).toBe(false);
    });

    it('should extract remote URL from config', async () => {
      const mockConfig = `
[remote "origin"]
  url = https://github.com/user/repo.git
  fetch = +refs/heads/*:refs/remotes/origin/*
      `;

      (fs.stat as jest.Mock).mockResolvedValue({ isDirectory: () => true });
      (fs.readFile as jest.Mock)
        .mockResolvedValueOnce(mockConfig)
        .mockResolvedValueOnce('ref: refs/heads/main');

      const result = await service.getRepositoryInfo('/path/to/repo');

      expect(result?.hasRemote).toBe(true);
      expect(result?.remotesUrl).toBe('https://github.com/user/repo.git');
      expect(result?.currentBranch).toBe('main');
    });
  });

  describe('validateRepository', () => {
    it('should validate valid repository', async () => {
      (fs.stat as jest.Mock).mockResolvedValue({ isDirectory: () => true });
      (fs.readFile as jest.Mock).mockRejectedValue(new Error());

      const result = await service.validateRepository('/valid/repo');

      expect(result.valid).toBe(true);
      expect(result.info).toBeDefined();
    });

    it('should return error for invalid repository', async () => {
      (fs.stat as jest.Mock).mockRejectedValue(new Error('ENOENT'));

      const result = await service.validateRepository('/invalid/repo');

      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('getScanSummary', () => {
    it('should summarize single scan result', () => {
      const scanResult = {
        scannedDirectories: 10,
        repositories: [
          {
            path: '/repo1',
            name: 'repo1',
            isGitRepository: true,
            hasRemote: true,
            remotesUrl: 'https://github.com/user/repo1',
          },
          {
            path: '/repo2',
            name: 'repo2',
            isGitRepository: true,
            hasRemote: false,
          },
        ],
        errors: [{ path: '/error', error: 'Access denied' }],
      };

      const summary = service.getScanSummary(scanResult);

      expect(summary.totalRepositories).toBe(2);
      expect(summary.withRemote).toBe(1);
      expect(summary.localOnly).toBe(1);
      expect(summary.totalScanned).toBe(10);
      expect(summary.totalErrors).toBe(1);
    });

    it('should summarize multiple scan results', () => {
      const scanResults = [
        {
          scannedDirectories: 5,
          repositories: [
            {
              path: '/repo1',
              name: 'repo1',
              isGitRepository: true,
              hasRemote: true,
            },
          ],
          errors: [],
        },
        {
          scannedDirectories: 3,
          repositories: [
            {
              path: '/repo2',
              name: 'repo2',
              isGitRepository: true,
              hasRemote: false,
            },
          ],
          errors: [{ path: '/err', error: 'Error' }],
        },
      ];

      const summary = service.getScanSummary(scanResults);

      expect(summary.totalRepositories).toBe(2);
      expect(summary.withRemote).toBe(1);
      expect(summary.localOnly).toBe(1);
      expect(summary.totalScanned).toBe(8);
      expect(summary.totalErrors).toBe(1);
    });
  });
});
