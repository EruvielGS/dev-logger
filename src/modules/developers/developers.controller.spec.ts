import { Test, TestingModule } from '@nestjs/testing';
import { DevelopersController } from './developers.controller';
import { DevelopersService } from './developers.service';
import { CreateDeveloperDto, UpdateDeveloperDto, AddGitIdentityDto } from './dto';
import { Developer } from './entities';

describe('DevelopersController', () => {
  let controller: DevelopersController;
  let service: jest.Mocked<DevelopersService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DevelopersController],
      providers: [
        {
          provide: DevelopersService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findOne: jest.fn(),
            findBySquad: jest.fn(),
            update: jest.fn(),
            addGitIdentity: jest.fn(),
            remove: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<DevelopersController>(DevelopersController);
    service = module.get(DevelopersService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a developer', async () => {
      const createDto: CreateDeveloperDto = {
        name: 'John Doe',
        email: 'john.doe@company.com',
        squad: 'DevTools',
        gitIdentities: [{ email: 'john.doe@company.com', name: 'John Doe' }],
      };

      const developer = { id: '123', ...createDto } as Developer;
      service.create.mockResolvedValue(developer);

      const result = await controller.create(createDto);

      expect(result).toEqual(developer);
      expect(service.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return all developers', async () => {
      const developers = [
        { id: '1', name: 'John Doe' },
        { id: '2', name: 'Jane Smith' },
      ] as Developer[];

      service.findAll.mockResolvedValue(developers);

      const result = await controller.findAll();

      expect(result).toEqual(developers);
      expect(service.findAll).toHaveBeenCalled();
    });
  });

  describe('findBySquad', () => {
    it('should return developers by squad', async () => {
      const developers = [
        { id: '1', name: 'John Doe', squad: 'DevTools' },
      ] as Developer[];

      service.findBySquad.mockResolvedValue(developers);

      const result = await controller.findBySquad('DevTools');

      expect(result).toEqual(developers);
      expect(service.findBySquad).toHaveBeenCalledWith('DevTools');
    });
  });

  describe('findOne', () => {
    it('should return a developer by ID', async () => {
      const developer = { id: '123', name: 'John Doe' } as Developer;
      service.findOne.mockResolvedValue(developer);

      const result = await controller.findOne('123');

      expect(result).toEqual(developer);
      expect(service.findOne).toHaveBeenCalledWith('123');
    });
  });

  describe('update', () => {
    it('should update a developer', async () => {
      const updateDto: UpdateDeveloperDto = { name: 'John Smith' };
      const developer = { id: '123', name: 'John Smith' } as Developer;

      service.update.mockResolvedValue(developer);

      const result = await controller.update('123', updateDto);

      expect(result).toEqual(developer);
      expect(service.update).toHaveBeenCalledWith('123', updateDto);
    });
  });

  describe('addGitIdentity', () => {
    it('should add a Git identity to a developer', async () => {
      const addIdentityDto: AddGitIdentityDto = {
        email: 'john@contractor.com',
        name: 'John D.',
      };
      const developer = {
        id: '123',
        gitIdentities: [addIdentityDto],
      } as Developer;

      service.addGitIdentity.mockResolvedValue(developer);

      const result = await controller.addGitIdentity('123', addIdentityDto);

      expect(result).toEqual(developer);
      expect(service.addGitIdentity).toHaveBeenCalledWith('123', addIdentityDto);
    });
  });

  describe('remove', () => {
    it('should remove a developer', async () => {
      service.remove.mockResolvedValue(undefined);

      await controller.remove('123');

      expect(service.remove).toHaveBeenCalledWith('123');
    });
  });
});
