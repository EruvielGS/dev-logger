import { Test, TestingModule } from '@nestjs/testing';
import { LoggerService } from './logger.service';
import { ConfigService } from '@nestjs/config';

describe('LoggerService', () => {
  let service: LoggerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoggerService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const config: Record<string, any> = {
                LOG_LEVEL: 'info',
                NODE_ENV: 'test',
              };
              return config[key] || defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<LoggerService>(LoggerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should set context', () => {
    service.setContext('TestContext');
    expect(service['context']).toBe('TestContext');
  });

  it('should log messages without throwing errors', () => {
    expect(() => service.log('Test log message')).not.toThrow();
    expect(() => service.error('Test error message')).not.toThrow();
    expect(() => service.warn('Test warning message')).not.toThrow();
    expect(() => service.debug('Test debug message')).not.toThrow();
  });

  it('should log with context', () => {
    service.setContext('TestContext');
    expect(() => service.log('Test with context')).not.toThrow();
  });
});
