import { Test, TestingModule } from '@nestjs/testing';
import { GitService } from './git.service';
import { LocalGitService } from './services/local-git.service';
import { IdentityMatcherService } from './services/identity-matcher.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Commit } from './entities/commit.entity';
import { Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { LoggerService } from '../common/services/logger.service';

describe('GitService', () => {
  let service: GitService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GitService,
        {
          provide: getRepositoryToken(Commit),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            delete: jest.fn(),
            createQueryBuilder: jest.fn(() => ({
              where: jest.fn().mockReturnThis(),
              getOne: jest.fn(),
            })),
          },
        },
        {
          provide: ProjectsService,
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: LocalGitService,
          useValue: {
            getCommits: jest.fn(),
            cloneRepository: jest.fn(),
          },
        },
        {
          provide: IdentityMatcherService,
          useValue: {
            findDeveloperByIdentity: jest.fn(),
          },
        },
        {
          provide: LoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            error: jest.fn(),
            warn: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<GitService>(GitService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('basic functionality', () => {
    it('should have analyzeRepository method', () => {
      expect(service.analyzeRepository).toBeDefined();
    });

    it('should have findAll method', () => {
      expect(service.findAll).toBeDefined();
    });

    it('should have findByProject method', () => {
      expect(service.findByProject).toBeDefined();
    });

    it('should have findByDeveloper method', () => {
      expect(service.findByDeveloper).toBeDefined();
    });

    it('should have findUnmatched method', () => {
      expect(service.findUnmatched).toBeDefined();
    });

    it('should have remove method', () => {
      expect(service.remove).toBeDefined();
    });
  });
});
