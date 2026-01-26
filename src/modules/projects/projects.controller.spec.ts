import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { GitPlatform, RepositoryVisibility, ActivityType } from '../common/enums';

describe('ProjectsController', () => {
  let controller: ProjectsController;
  let service: ProjectsService;

  const mockProject = {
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

  const mockProjectsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    findBySquad: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProjectsController],
      providers: [
        {
          provide: ProjectsService,
          useValue: mockProjectsService,
        },
      ],
    }).compile();

    controller = module.get<ProjectsController>(ProjectsController);
    service = module.get<ProjectsService>(ProjectsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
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

      mockProjectsService.create.mockResolvedValue(mockProject);

      const result = await controller.create(createDto);

      expect(service.create).toHaveBeenCalledWith(createDto);
      expect(result).toEqual(mockProject);
    });
  });

  describe('findAll', () => {
    it('should return an array of projects', async () => {
      mockProjectsService.findAll.mockResolvedValue([mockProject]);

      const result = await controller.findAll();

      expect(service.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockProject]);
    });
  });

  describe('findOne', () => {
    it('should return a single project', async () => {
      mockProjectsService.findOne.mockResolvedValue(mockProject);

      const result = await controller.findOne(mockProject.id);

      expect(service.findOne).toHaveBeenCalledWith(mockProject.id);
      expect(result).toEqual(mockProject);
    });
  });

  describe('update', () => {
    it('should update a project', async () => {
      const updateDto = { name: 'updated-project' };
      const updatedProject = { ...mockProject, ...updateDto };

      mockProjectsService.update.mockResolvedValue(updatedProject);

      const result = await controller.update(mockProject.id, updateDto);

      expect(service.update).toHaveBeenCalledWith(mockProject.id, updateDto);
      expect(result.name).toBe('updated-project');
    });
  });

  describe('remove', () => {
    it('should remove a project', async () => {
      mockProjectsService.remove.mockResolvedValue(undefined);

      await controller.remove(mockProject.id);

      expect(service.remove).toHaveBeenCalledWith(mockProject.id);
    });
  });

  describe('findBySquad', () => {
    it('should return projects by squad', async () => {
      mockProjectsService.findBySquad.mockResolvedValue([mockProject]);

      const result = await controller.findBySquad('DevTools');

      expect(service.findBySquad).toHaveBeenCalledWith('DevTools');
      expect(result).toEqual([mockProject]);
    });
  });
});
