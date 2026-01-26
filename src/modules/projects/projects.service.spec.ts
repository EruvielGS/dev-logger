import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProjectsService } from './projects.service';
import { Project } from './entities/project.entity';
import { LoggerService } from '../common/services/logger.service';
import { ProjectNotFoundError } from '../common/exceptions';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../common/enums';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let repository: Repository<Project>;

  const mockProject: Project = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: 'test-project',
    type: GitPlatform.LOCAL,
    repository: '/path/to/repo',
    visibility: RepositoryVisibility.LOCAL,
    squad: 'DevTools',
    defaultType: ActivityType.BACKEND,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    remove: jest.fn(),
  };

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        {
          provide: getRepositoryToken(Project),
          useValue: mockRepository,
        },
        {
          provide: LoggerService,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
    repository = module.get<Repository<Project>>(getRepositoryToken(Project));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new project', async () => {
      const createDto = {
        name: 'test-project',
        type: GitPlatform.LOCAL,
        repository: '/path/to/repo',
        visibility: RepositoryVisibility.LOCAL,
        squad: 'DevTools',
        defaultType: ActivityType.BACKEND,
      };

      mockRepository.create.mockReturnValue(mockProject);
      mockRepository.save.mockResolvedValue(mockProject);

      const result = await service.create(createDto);

      expect(repository.create).toHaveBeenCalledWith(createDto);
      expect(repository.save).toHaveBeenCalled();
      expect(result).toEqual(mockProject);
    });
  });

  describe('findAll', () => {
    it('should return an array of projects', async () => {
      mockRepository.find.mockResolvedValue([mockProject]);

      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalled();
      expect(result).toEqual([mockProject]);
    });
  });

  describe('findOne', () => {
    it('should return a project by id', async () => {
      mockRepository.findOne.mockResolvedValue(mockProject);

      const result = await service.findOne(mockProject.id);

      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: mockProject.id } });
      expect(result).toEqual(mockProject);
    });

    it('should throw ProjectNotFoundError when project does not exist', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        ProjectNotFoundError,
      );
    });
  });

  describe('update', () => {
    it('should update a project', async () => {
      const updateDto = { name: 'updated-project' };
      const updatedProject = { ...mockProject, ...updateDto };

      mockRepository.findOne.mockResolvedValue(mockProject);
      mockRepository.save.mockResolvedValue(updatedProject);

      const result = await service.update(mockProject.id, updateDto);

      expect(repository.findOne).toHaveBeenCalled();
      expect(repository.save).toHaveBeenCalled();
      expect(result.name).toBe('updated-project');
    });
  });

  describe('remove', () => {
    it('should remove a project', async () => {
      mockRepository.findOne.mockResolvedValue(mockProject);
      mockRepository.remove.mockResolvedValue(mockProject);

      await service.remove(mockProject.id);

      expect(repository.findOne).toHaveBeenCalled();
      expect(repository.remove).toHaveBeenCalledWith(mockProject);
    });
  });

  describe('findBySquad', () => {
    it('should return projects filtered by squad', async () => {
      mockRepository.find.mockResolvedValue([mockProject]);

      const result = await service.findBySquad('DevTools');

      expect(repository.find).toHaveBeenCalledWith({
        where: { squad: 'DevTools' },
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual([mockProject]);
    });
  });
});
