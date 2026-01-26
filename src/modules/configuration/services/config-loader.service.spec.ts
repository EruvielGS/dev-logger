import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigLoaderService } from './config-loader.service';
import { LoggerService } from '../../common/services/logger.service';
import { Project } from '../../projects/entities/project.entity';
import { Developer, GitIdentity } from '../../developers/entities';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../../common/enums';
import { YamlConfigDto } from '../dto';

describe('ConfigLoaderService', () => {
  let service: ConfigLoaderService;
  let projectRepository: jest.Mocked<Repository<Project>>;
  let developerRepository: jest.Mocked<Repository<Developer>>;
  let gitIdentityRepository: jest.Mocked<Repository<GitIdentity>>;
  let logger: jest.Mocked<LoggerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConfigLoaderService,
        {
          provide: getRepositoryToken(Project),
          useValue: {
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Developer),
          useValue: {
            find: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(GitIdentity),
          useValue: {
            create: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: LoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ConfigLoaderService>(ConfigLoaderService);
    projectRepository = module.get(getRepositoryToken(Project));
    developerRepository = module.get(getRepositoryToken(Developer));
    gitIdentityRepository = module.get(getRepositoryToken(GitIdentity));
    logger = module.get(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('loadConfiguration', () => {
    it('should load configuration into database', async () => {
      const config: YamlConfigDto = {
        projects: [
          {
            name: 'test-project',
            type: 'backend',
            repository: 'https://github.com/test/repo',
            squad: 'DevTools',
          },
        ],
        developers: [
          {
            name: 'John Doe',
            email: 'john@company.com',
            squad: 'DevTools',
            gitIdentities: [{ email: 'john@company.com', name: 'John Doe' }],
          },
        ],
      };

      gitIdentityRepository.delete.mockResolvedValue(undefined as any);
      developerRepository.delete.mockResolvedValue(undefined as any);
      projectRepository.delete.mockResolvedValue(undefined as any);

      projectRepository.create.mockImplementation((data) => data as Project);
      projectRepository.save.mockResolvedValue({} as Project);

      developerRepository.create.mockImplementation((data) => data as Developer);
      developerRepository.save.mockResolvedValue({} as Developer);

      gitIdentityRepository.create.mockImplementation((data) => data as GitIdentity);

      await service.loadConfiguration(config);

      expect(projectRepository.delete).toHaveBeenCalled();
      expect(developerRepository.delete).toHaveBeenCalled();
      expect(projectRepository.save).toHaveBeenCalled();
      expect(developerRepository.save).toHaveBeenCalled();
    });
  });

  describe('exportConfiguration', () => {
    it('should export configuration from database', async () => {
      const projects = [
        {
          id: '1',
          name: 'test-project',
          type: GitPlatform.GITHUB,
          repository: 'https://github.com/test/repo',
          squad: 'DevTools',
          platform: GitPlatform.GITHUB,
          visibility: RepositoryVisibility.PRIVATE,
          defaultType: ActivityType.BACKEND,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as Project,
      ];

      const developers = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@company.com',
          squad: 'DevTools',
          gitIdentities: [
            {
              id: '1',
              email: 'john@company.com',
              name: 'John Doe',
            } as GitIdentity,
          ],
        } as Developer,
      ];

      projectRepository.find.mockResolvedValue(projects);
      developerRepository.find.mockResolvedValue(developers);

      const result = await service.exportConfiguration();

      expect(result.projects).toHaveLength(1);
      expect(result.developers).toHaveLength(1);
      expect(result.projects[0].name).toBe('test-project');
      expect(result.developers[0].name).toBe('John Doe');
    });
  });
});
