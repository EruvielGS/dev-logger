import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BitacoraService } from '../services/bitacora.service';
import { BitacoraActivity } from '../entities/bitacora-activity.entity';
import { DevelopersService } from '../../developers/developers.service';
import { ProjectsService } from '../../projects/projects.service';
import { ActivityType, ConfidenceLevel } from '../../ai/interfaces';
import { CreateActivityDto } from '../dto';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('BitacoraService', () => {
  let service: BitacoraService;
  let repository: Repository<BitacoraActivity>;
  let developersService: DevelopersService;
  let projectsService: ProjectsService;

  const mockDeveloper = {
    id: 'dev-123',
    name: 'John Doe',
    email: 'john@example.com',
    gitIdentities: [],
  };

  const mockProject = {
    id: 'proj-123',
    name: 'Test Project',
    repository: 'https://github.com/test/repo',
  };

  const mockActivity = {
    id: 'activity-123',
    developer: mockDeveloper,
    project: mockProject,
    date: new Date('2026-01-20'),
    type: ActivityType.BACKEND,
    description: 'Implemented user authentication',
    notes: 'Using JWT tokens',
    hours: 3.5,
    commits: ['abc123'],
    confidence: ConfidenceLevel.HIGH,
    aiGenerated: false,
    aiModel: null,
    tags: ['auth', 'security'],
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BitacoraService,
        {
          provide: getRepositoryToken(BitacoraActivity),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            remove: jest.fn(),
            createQueryBuilder: jest.fn(),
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
      ],
    }).compile();

    service = module.get<BitacoraService>(BitacoraService);
    repository = module.get<Repository<BitacoraActivity>>(getRepositoryToken(BitacoraActivity));
    developersService = module.get<DevelopersService>(DevelopersService);
    projectsService = module.get<ProjectsService>(ProjectsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto: CreateActivityDto = {
      developerId: 'dev-123',
      projectId: 'proj-123',
      date: new Date('2026-01-20'),
      type: ActivityType.BACKEND,
      description: 'Implemented user authentication',
      notes: 'Using JWT tokens',
      hours: 3.5,
      commits: ['abc123'],
      tags: ['auth', 'security'],
    };

    it('should create an activity successfully', async () => {
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);
      jest.spyOn(repository, 'create').mockReturnValue(mockActivity as any);
      jest.spyOn(repository, 'save').mockResolvedValue(mockActivity as any);

      // Mock query builder for daily hours validation
      const mockQueryBuilder: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder);

      const result = await service.create(createDto);

      expect(result).toEqual(mockActivity);
      expect(developersService.findOne).toHaveBeenCalledWith('dev-123');
      expect(projectsService.findOne).toHaveBeenCalledWith('proj-123');
      expect(repository.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException if developer not found', async () => {
      jest.spyOn(developersService, 'findOne').mockResolvedValue(null as any);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if project not found', async () => {
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(null as any);

      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for future dates', async () => {
      const futureDto = {
        ...createDto,
        date: new Date('2027-01-01'),
      };

      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);

      await expect(service.create(futureDto)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if daily hours exceed 16', async () => {
      jest.spyOn(developersService, 'findOne').mockResolvedValue(mockDeveloper as any);
      jest.spyOn(projectsService, 'findOne').mockResolvedValue(mockProject as any);

      // Mock existing activities for the day
      const existingActivity = {
        ...mockActivity,
        hours: 14,
      };

      const mockQueryBuilder: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([existingActivity]),
      };
      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder);

      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
      await expect(service.create(createDto)).rejects.toThrow(/exceeding 16h limit/);
    });
  });

  describe('findAll', () => {
    it('should return all activities', async () => {
      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockActivity]),
      };

      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder);

      const result = await service.findAll();

      expect(result).toEqual([mockActivity]);
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('activity.developer', 'developer');
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('activity.project', 'project');
    });

    it('should filter activities by developerId', async () => {
      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockActivity]),
      };

      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder);

      await service.findAll({ developerId: 'dev-123' });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'activity.developerId = :developerId',
        { developerId: 'dev-123' },
      );
    });
  });

  describe('findOne', () => {
    it('should return an activity by id', async () => {
      jest.spyOn(repository, 'findOne').mockResolvedValue(mockActivity as any);

      const result = await service.findOne('activity-123');

      expect(result).toEqual(mockActivity);
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 'activity-123' },
        relations: ['developer', 'project'],
      });
    });

    it('should throw NotFoundException if activity not found', async () => {
      jest.spyOn(repository, 'findOne').mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an activity', async () => {
      const updateDto = {
        description: 'Updated description',
        hours: 4.0,
      };

      jest.spyOn(repository, 'findOne').mockResolvedValue(mockActivity as any);
      jest.spyOn(repository, 'save').mockResolvedValue({
        ...mockActivity,
        ...updateDto,
      } as any);

      const mockQueryBuilder: any = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest.spyOn(repository, 'createQueryBuilder').mockReturnValue(mockQueryBuilder);

      const result = await service.update('activity-123', updateDto);

      expect(result.description).toBe(updateDto.description);
      expect(result.hours).toBe(updateDto.hours);
    });
  });

  describe('remove', () => {
    it('should delete an activity', async () => {
      jest.spyOn(repository, 'findOne').mockResolvedValue(mockActivity as any);
      jest.spyOn(repository, 'remove').mockResolvedValue(mockActivity as any);

      await service.remove('activity-123');

      expect(repository.remove).toHaveBeenCalledWith(mockActivity);
    });
  });

  describe('getStats', () => {
    it('should return statistics', async () => {
      const activity1 = {
        ...mockActivity,
        hours: 3.5,
        type: ActivityType.BACKEND,
        aiGenerated: false,
      };

      const activity2 = {
        ...mockActivity,
        id: 'activity-456',
        hours: 2.5,
        type: ActivityType.FRONTEND,
        aiGenerated: true,
      };

      const activities = [activity1, activity2];

      jest.spyOn(service, 'findAll').mockResolvedValue(activities as any);

      const stats = await service.getStats();

      expect(stats.totalHours).toBe(6.0);
      expect(stats.totalActivities).toBe(2);
      expect(stats.hoursByType[ActivityType.BACKEND]).toBe(3.5);
      expect(stats.hoursByType[ActivityType.FRONTEND]).toBe(2.5);
      expect(stats.aiGeneratedPercentage).toBe(50);
    });
  });
});
