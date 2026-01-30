import { Test, TestingModule } from '@nestjs/testing';
import { ConfigSchemaValidator } from './config-schema-validator.service';
import { LoggerService } from '../../common/services/logger.service';
import { InvalidConfigurationError } from '../../common/exceptions/custom.exceptions';

describe('ConfigSchemaValidator', () => {
  let service: ConfigSchemaValidator;
  let loggerService: LoggerService;

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConfigSchemaValidator,
        {
          provide: LoggerService,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<ConfigSchemaValidator>(ConfigSchemaValidator);
    loggerService = module.get<LoggerService>(LoggerService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateYamlConfig', () => {
    it('should validate valid configuration', () => {
      const validConfig = {
        projects: [
          {
            id: 'proj-1',
            name: 'Test Project',
            gitPlatform: 'github',
            repositoryUrl: 'https://github.com/test/repo',
          },
        ],
        developers: [
          {
            id: 'dev-1',
            name: 'John Doe',
            email: 'john@example.com',
            gitIdentities: [
              {
                name: 'John Doe',
                email: 'john@example.com',
              },
            ],
          },
        ],
      };

      const result = service.validateYamlConfig(validConfig);

      expect(result).toBeDefined();
      expect(result.projects).toHaveLength(1);
      expect(result.developers).toHaveLength(1);
    });

    it('should throw error for missing required fields', () => {
      const invalidConfig = {
        projects: [
          {
            id: 'proj-1',
            // Missing required fields
          },
        ],
        developers: [],
      };

      expect(() => service.validateYamlConfig(invalidConfig)).toThrow(
        InvalidConfigurationError,
      );
    });

    it('should apply default values', () => {
      const config = {
        projects: [
          {
            id: 'proj-1',
            name: 'Test Project',
            gitPlatform: 'github',
            repositoryUrl: 'https://github.com/test/repo',
          },
        ],
        developers: [
          {
            id: 'dev-1',
            name: 'John Doe',
            email: 'john@example.com',
            gitIdentities: [
              {
                name: 'John Doe',
                email: 'john@example.com',
              },
            ],
          },
        ],
      };

      const result = service.validateYamlConfig(config);

      expect(result.projects[0].defaultBranch).toBe('main');
      expect(result.projects[0].visibility).toBe('private');
      expect(result.developers[0].active).toBe(true);
    });

    it('should strip unknown properties', () => {
      const config = {
        projects: [
          {
            id: 'proj-1',
            name: 'Test Project',
            gitPlatform: 'github',
            repositoryUrl: 'https://github.com/test/repo',
            unknownField: 'should be removed',
          },
        ],
        developers: [
          {
            id: 'dev-1',
            name: 'John Doe',
            email: 'john@example.com',
            gitIdentities: [
              {
                name: 'John Doe',
                email: 'john@example.com',
              },
            ],
            anotherUnknown: 'should also be removed',
          },
        ],
      };

      const result = service.validateYamlConfig(config);

      expect(result.projects[0]).not.toHaveProperty('unknownField');
      expect(result.developers[0]).not.toHaveProperty('anotherUnknown');
    });
  });

  describe('validateProject', () => {
    it('should validate valid project', () => {
      const validProject = {
        id: 'proj-1',
        name: 'Test Project',
        gitPlatform: 'gitlab',
        repositoryUrl: 'https://gitlab.com/test/repo',
      };

      const result = service.validateProject(validProject);

      expect(result).toBeDefined();
      expect(result.id).toBe('proj-1');
    });

    it('should throw error for invalid git platform', () => {
      const invalidProject = {
        id: 'proj-1',
        name: 'Test Project',
        gitPlatform: 'invalid',
        repositoryUrl: 'https://github.com/test/repo',
      };

      expect(() => service.validateProject(invalidProject)).toThrow(
        InvalidConfigurationError,
      );
    });

    it('should throw error for invalid repository URL', () => {
      const invalidProject = {
        id: 'proj-1',
        name: 'Test Project',
        gitPlatform: 'github',
        repositoryUrl: 'not-a-valid-url',
      };

      expect(() => service.validateProject(invalidProject)).toThrow(
        InvalidConfigurationError,
      );
    });
  });

  describe('validateDeveloper', () => {
    it('should validate valid developer', () => {
      const validDeveloper = {
        id: 'dev-1',
        name: 'Jane Smith',
        email: 'jane@example.com',
        gitIdentities: [
          {
            name: 'Jane Smith',
            email: 'jane@example.com',
          },
        ],
      };

      const result = service.validateDeveloper(validDeveloper);

      expect(result).toBeDefined();
      expect(result.id).toBe('dev-1');
      expect(result.active).toBe(true);
    });

    it('should throw error for invalid email', () => {
      const invalidDeveloper = {
        id: 'dev-1',
        name: 'Jane Smith',
        email: 'not-an-email',
        gitIdentities: [
          {
            name: 'Jane Smith',
            email: 'jane@example.com',
          },
        ],
      };

      expect(() => service.validateDeveloper(invalidDeveloper)).toThrow(
        InvalidConfigurationError,
      );
    });

    it('should require at least one git identity', () => {
      const invalidDeveloper = {
        id: 'dev-1',
        name: 'Jane Smith',
        email: 'jane@example.com',
        gitIdentities: [],
      };

      expect(() => service.validateDeveloper(invalidDeveloper)).toThrow(
        InvalidConfigurationError,
      );
    });
  });

  describe('isValid', () => {
    it('should return true for valid configuration', () => {
      const validConfig = {
        projects: [
          {
            id: 'proj-1',
            name: 'Test Project',
            gitPlatform: 'github',
            repositoryUrl: 'https://github.com/test/repo',
          },
        ],
        developers: [
          {
            id: 'dev-1',
            name: 'John Doe',
            email: 'john@example.com',
            gitIdentities: [
              {
                name: 'John Doe',
                email: 'john@example.com',
              },
            ],
          },
        ],
      };

      expect(service.isValid(validConfig)).toBe(true);
    });

    it('should return false for invalid configuration', () => {
      const invalidConfig = {
        projects: [],
        developers: [],
      };

      expect(service.isValid(invalidConfig)).toBe(false);
    });
  });

  describe('getValidationErrors', () => {
    it('should return empty array for valid configuration', () => {
      const validConfig = {
        projects: [
          {
            id: 'proj-1',
            name: 'Test Project',
            gitPlatform: 'github',
            repositoryUrl: 'https://github.com/test/repo',
          },
        ],
        developers: [
          {
            id: 'dev-1',
            name: 'John Doe',
            email: 'john@example.com',
            gitIdentities: [
              {
                name: 'John Doe',
                email: 'john@example.com',
              },
            ],
          },
        ],
      };

      const errors = service.getValidationErrors(validConfig);
      expect(errors).toEqual([]);
    });

    it('should return error messages for invalid configuration', () => {
      const invalidConfig = {
        projects: [],
        developers: [],
      };

      const errors = service.getValidationErrors(invalidConfig);
      expect(errors.length).toBeGreaterThan(0);
    });
  });
});
