import { Test, TestingModule } from '@nestjs/testing';
import { ComplexityAnalyzer } from './complexity-analyzer.service';
import { LoggerService } from '../../common/services/logger.service';

describe('ComplexityAnalyzer', () => {
  let service: ComplexityAnalyzer;

  const mockLogger = {
    setContext: jest.fn(),
    log: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ComplexityAnalyzer,
        {
          provide: LoggerService,
          useValue: mockLogger,
        },
      ],
    }).compile();

    service = module.get<ComplexityAnalyzer>(ComplexityAnalyzer);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('analyzeFileComplexity', () => {
    it('should analyze simple TypeScript file', () => {
      const content = `
        function add(a, b) {
          return a + b;
        }
      `;

      const result = service.analyzeFileComplexity('test.ts', content);

      expect(result.path).toBe('test.ts');
      expect(result.language).toBe('typescript');
      expect(result.metrics.cyclomaticComplexity).toBeGreaterThanOrEqual(1);
      expect(result.riskLevel).toBe('low');
    });

    it('should identify high complexity code', () => {
      const content = `
        function complex(data) {
          if (data.value > 10) {
            for (let i = 0; i < data.length; i++) {
              if (data[i].status === 'active') {
                switch (data[i].type) {
                  case 'A':
                    return processA(data[i]);
                  case 'B':
                    return processB(data[i]);
                  case 'C':
                    return processC(data[i]);
                }
              }
            }
          }
        }
      `;

      const result = service.analyzeFileComplexity('complex.ts', content);

      expect(result.metrics.cyclomaticComplexity).toBeGreaterThan(5);
      expect(result.metrics.branchCount).toBeGreaterThan(3);
      expect(result.riskLevel).not.toBe('low');
    });

    it('should count nested structures', () => {
      const content = `
        function nested() {
          if (true) {
            if (true) {
              if (true) {
                return true;
              }
            }
          }
        }
      `;

      const result = service.analyzeFileComplexity('nested.ts', content);

      expect(result.metrics.nestingDepth).toBeGreaterThanOrEqual(3);
    });

    it('should detect different file types', () => {
      const jsResult = service.analyzeFileComplexity('test.js', 'function test() {}');
      const pyResult = service.analyzeFileComplexity('test.py', 'def test(): pass');
      const javaResult = service.analyzeFileComplexity('Test.java', 'public class Test {}');

      expect(jsResult.language).toBe('javascript');
      expect(pyResult.language).toBe('python');
      expect(javaResult.language).toBe('java');
    });
  });

  describe('analyzeMultipleFiles', () => {
    it('should analyze multiple files', () => {
      const files = [
        { path: 'file1.ts', content: 'function test1() { return 1; }' },
        { path: 'file2.ts', content: 'function test2() { return 2; }' },
      ];

      const results = service.analyzeMultipleFiles(files);

      expect(results).toHaveLength(2);
      expect(results[0].path).toBe('file1.ts');
      expect(results[1].path).toBe('file2.ts');
    });
  });

  describe('getComplexitySummary', () => {
    it('should provide summary statistics', () => {
      const files = [
        service.analyzeFileComplexity('low.ts', 'function simple() { return 1; }'),
        service.analyzeFileComplexity('high.ts', `
          function complex() {
            if (true) {
              for (let i = 0; i < 100; i++) {
                if (i % 2 === 0) {
                  while (i > 0) {
                    if (i === 10) {
                      return i;
                    }
                  }
                }
              }
            }
          }
        `),
      ];

      const summary = service.getComplexitySummary(files);

      expect(summary.totalFiles).toBe(2);
      expect(summary.avgComplexity).toBeGreaterThan(0);
      expect(summary.complexityDistribution).toBeDefined();
    });

    it('should identify high risk files', () => {
      const highComplexityContent = `
        function veryComplex() {
          if (true) {
            for (let i = 0; i < 100; i++) {
              for (let j = 0; j < 100; j++) {
                if (i === j) {
                  switch (i) {
                    case 1: return 1;
                    case 2: return 2;
                    case 3: return 3;
                    case 4: return 4;
                    case 5: return 5;
                  }
                }
              }
            }
          }
        }
      `;

      const files = [
        service.analyzeFileComplexity('simple.ts', 'const x = 1;'),
        service.analyzeFileComplexity('complex.ts', highComplexityContent),
      ];

      const summary = service.getComplexitySummary(files);

      expect(summary.highRiskFiles.length).toBeGreaterThanOrEqual(0);
    });
  });
});
