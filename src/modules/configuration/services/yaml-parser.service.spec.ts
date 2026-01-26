import { Test, TestingModule } from '@nestjs/testing';
import { YamlParserService } from './yaml-parser.service';
import { LoggerService } from '../../common/services/logger.service';
import { YamlConfigDto } from '../dto';
import * as fs from 'fs/promises';
import * as path from 'path';

jest.mock('fs/promises');

describe('YamlParserService', () => {
  let service: YamlParserService;
  let logger: jest.Mocked<LoggerService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        YamlParserService,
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

    service = module.get<YamlParserService>(YamlParserService);
    logger = module.get(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('parseYamlFile', () => {
    it('should parse a valid YAML file', async () => {
      const yamlContent = `
projects:
  - name: test-project
    type: backend
    repository: https://github.com/test/repo
    squad: DevTools
developers:
  - name: John Doe
    email: john@company.com
    squad: DevTools
    gitIdentities:
      - email: john@company.com
        name: John Doe
`;

      (fs.readFile as jest.Mock).mockResolvedValue(yamlContent);

      const result = await service.parseYamlFile('/path/to/config.yaml');

      expect(result).toBeDefined();
      expect(result.projects).toHaveLength(1);
      expect(result.developers).toHaveLength(1);
      expect(result.projects[0].name).toBe('test-project');
      expect(result.developers[0].name).toBe('John Doe');
    });

    it('should throw error for invalid YAML', async () => {
      (fs.readFile as jest.Mock).mockRejectedValue(new Error('File not found'));

      await expect(service.parseYamlFile('/invalid/path.yaml')).rejects.toThrow();
    });
  });

  describe('exportToYaml', () => {
    it('should export configuration to YAML string', async () => {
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

      const yamlString = await service.exportToYaml(config);

      expect(yamlString).toContain('test-project');
      expect(yamlString).toContain('John Doe');
      expect(yamlString).toContain('projects:');
      expect(yamlString).toContain('developers:');
    });
  });

  describe('saveYamlFile', () => {
    it('should save YAML content to file', async () => {
      (fs.writeFile as jest.Mock).mockResolvedValue(undefined);

      const yamlContent = 'test: content';
      await service.saveYamlFile('/path/to/output.yaml', yamlContent);

      expect(fs.writeFile).toHaveBeenCalledWith('/path/to/output.yaml', yamlContent, 'utf8');
    });

    it('should throw error if file write fails', async () => {
      (fs.writeFile as jest.Mock).mockRejectedValue(new Error('Permission denied'));

      await expect(service.saveYamlFile('/invalid/path.yaml', 'content')).rejects.toThrow();
    });
  });
});
