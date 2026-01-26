import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DevelopersService } from './developers.service';
import { Developer, GitIdentity } from './entities';
import { LoggerService } from '../common/services/logger.service';
import { DeveloperNotFoundError } from '../common/exceptions';
import { CreateDeveloperDto, UpdateDeveloperDto, AddGitIdentityDto } from './dto';

describe('DevelopersService', () => {
  let service: DevelopersService;
  let developerRepository: jest.Mocked<Repository<Developer>>;
  let gitIdentityRepository: jest.Mocked<Repository<GitIdentity>>;
  let logger: jest.Mocked<LoggerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevelopersService,
        {
          provide: getRepositoryToken(Developer),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(GitIdentity),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            remove: jest.fn(),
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

    service = module.get<DevelopersService>(DevelopersService);
    developerRepository = module.get(getRepositoryToken(Developer));
    gitIdentityRepository = module.get(getRepositoryToken(GitIdentity));
    logger = module.get(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a developer with Git identities', async () => {
      const createDto: CreateDeveloperDto = {
        name: 'John Doe',
        email: 'john.doe@company.com',
        squad: 'DevTools',
        gitIdentities: [
          { email: 'john.doe@company.com', name: 'John Doe' },
          { email: 'jdoe@personal.com', name: 'jdoe' },
        ],
      };

      const gitIdentities = [
        { id: '1', email: 'john.doe@company.com', name: 'John Doe' },
        { id: '2', email: 'jdoe@personal.com', name: 'jdoe' },
      ] as GitIdentity[];

      const developer = {
        id: '123',
        ...createDto,
        gitIdentities,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Developer;

      gitIdentityRepository.create.mockImplementation((data) => data as GitIdentity);
      developerRepository.create.mockReturnValue(developer);
      developerRepository.save.mockResolvedValue(developer);

      const result = await service.create(createDto);

      expect(result).toEqual(developer);
      expect(developerRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: createDto.name,
          email: createDto.email,
          squad: createDto.squad,
        }),
      );
      expect(developerRepository.save).toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all developers', async () => {
      const developers = [
        { id: '1', name: 'John Doe', email: 'john@company.com' },
        { id: '2', name: 'Jane Smith', email: 'jane@company.com' },
      ] as Developer[];

      developerRepository.find.mockResolvedValue(developers);

      const result = await service.findAll();

      expect(result).toEqual(developers);
      expect(developerRepository.find).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a developer by ID', async () => {
      const developer = {
        id: '123',
        name: 'John Doe',
        email: 'john@company.com',
      } as Developer;

      developerRepository.findOne.mockResolvedValue(developer);

      const result = await service.findOne('123');

      expect(result).toEqual(developer);
      expect(developerRepository.findOne).toHaveBeenCalledWith({ where: { id: '123' } });
    });

    it('should throw DeveloperNotFoundError when developer does not exist', async () => {
      developerRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(DeveloperNotFoundError);
    });
  });

  describe('findBySquad', () => {
    it('should return developers by squad', async () => {
      const developers = [
        { id: '1', name: 'John Doe', squad: 'DevTools' },
        { id: '2', name: 'Jane Smith', squad: 'DevTools' },
      ] as Developer[];

      developerRepository.find.mockResolvedValue(developers);

      const result = await service.findBySquad('DevTools');

      expect(result).toEqual(developers);
      expect(developerRepository.find).toHaveBeenCalledWith({
        where: { squad: 'DevTools' },
      });
    });
  });

  describe('update', () => {
    it('should update a developer', async () => {
      const existingDeveloper = {
        id: '123',
        name: 'John Doe',
        email: 'john@company.com',
        squad: 'DevTools',
        gitIdentities: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Developer;

      const updateDto: UpdateDeveloperDto = {
        name: 'John Smith',
        squad: 'Platform',
      };

      const updatedDeveloper = {
        ...existingDeveloper,
        ...updateDto,
      } as Developer;

      developerRepository.findOne.mockResolvedValue(existingDeveloper);
      developerRepository.save.mockResolvedValue(updatedDeveloper);

      const result = await service.update('123', updateDto);

      expect(result.name).toBe('John Smith');
      expect(result.squad).toBe('Platform');
      expect(developerRepository.save).toHaveBeenCalled();
    });

    it('should throw DeveloperNotFoundError when updating non-existent developer', async () => {
      developerRepository.findOne.mockResolvedValue(null);

      await expect(service.update('999', {})).rejects.toThrow(DeveloperNotFoundError);
    });
  });

  describe('addGitIdentity', () => {
    it('should add a Git identity to a developer', async () => {
      const developer = {
        id: '123',
        name: 'John Doe',
        email: 'john@company.com',
        squad: 'DevTools',
        gitIdentities: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Developer;

      const addIdentityDto: AddGitIdentityDto = {
        email: 'john@contractor.com',
        name: 'John D.',
      };

      const updatedDeveloper = {
        ...developer,
        gitIdentities: [addIdentityDto],
      } as Developer;

      developerRepository.findOne
        .mockResolvedValueOnce(developer)
        .mockResolvedValueOnce(updatedDeveloper);
      gitIdentityRepository.create.mockReturnValue(addIdentityDto as GitIdentity);
      gitIdentityRepository.save.mockResolvedValue(addIdentityDto as GitIdentity);

      const result = await service.addGitIdentity('123', addIdentityDto);

      expect(gitIdentityRepository.create).toHaveBeenCalledWith({
        ...addIdentityDto,
        developer,
      });
      expect(gitIdentityRepository.save).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should remove a developer', async () => {
      const developer = {
        id: '123',
        name: 'John Doe',
      } as Developer;

      developerRepository.findOne.mockResolvedValue(developer);
      developerRepository.remove.mockResolvedValue(developer);

      await service.remove('123');

      expect(developerRepository.remove).toHaveBeenCalledWith(developer);
    });

    it('should throw DeveloperNotFoundError when removing non-existent developer', async () => {
      developerRepository.findOne.mockResolvedValue(null);

      await expect(service.remove('999')).rejects.toThrow(DeveloperNotFoundError);
    });
  });
});
