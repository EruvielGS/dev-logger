import { Test, TestingModule } from '@nestjs/testing';
import { FileTypeAnalyzer, FileType } from './file-type-analyzer.service';

describe('FileTypeAnalyzer', () => {
  let service: FileTypeAnalyzer;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FileTypeAnalyzer],
    }).compile();

    service = module.get<FileTypeAnalyzer>(FileTypeAnalyzer);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('classifyFile', () => {
    it('should classify TypeScript backend files', () => {
      expect(service.classifyFile('src/service.ts')).toBe(FileType.BACKEND);
      expect(service.classifyFile('src/controller.js')).toBe(FileType.BACKEND);
    });

    it('should classify Python files as backend', () => {
      expect(service.classifyFile('app.py')).toBe(FileType.BACKEND);
      expect(service.classifyFile('utils.pyw')).toBe(FileType.BACKEND);
    });

    it('should classify frontend files', () => {
      expect(service.classifyFile('App.vue')).toBe(FileType.FRONTEND);
      expect(service.classifyFile('index.html')).toBe(FileType.FRONTEND);
      expect(service.classifyFile('styles.css')).toBe(FileType.FRONTEND);
      expect(service.classifyFile('styles.scss')).toBe(FileType.FRONTEND);
    });

    it('should classify test files with highest priority', () => {
      expect(service.classifyFile('app.spec.ts')).toBe(FileType.TEST);
      expect(service.classifyFile('utils.test.js')).toBe(FileType.TEST);
      expect(service.classifyFile('__tests__/component.tsx')).toBe(FileType.TEST);
      expect(service.classifyFile('src/tests/unit.py')).toBe(FileType.TEST);
    });

    it('should classify config files', () => {
      expect(service.classifyFile('package.json')).toBe(FileType.CONFIG);
      expect(service.classifyFile('tsconfig.json')).toBe(FileType.CONFIG);
      expect(service.classifyFile('config.yaml')).toBe(FileType.CONFIG);
      expect(service.classifyFile('.env')).toBe(FileType.CONFIG);
      expect(service.classifyFile('Dockerfile')).toBe(FileType.CONFIG);
    });

    it('should classify documentation files', () => {
      expect(service.classifyFile('README.md')).toBe(FileType.DOCS);
      expect(service.classifyFile('CHANGELOG.md')).toBe(FileType.DOCS);
      expect(service.classifyFile('LICENSE')).toBe(FileType.DOCS);
      expect(service.classifyFile('docs/guide.txt')).toBe(FileType.DOCS);
    });

    it('should classify unknown files as other', () => {
      expect(service.classifyFile('image.png')).toBe(FileType.OTHER);
      expect(service.classifyFile('data.csv')).toBe(FileType.OTHER);
    });
  });

  describe('getFileTypeStatistics', () => {
    it('should count files by type', () => {
      const files = [
        'src/app.ts',
        'src/app.spec.ts',
        'README.md',
        'package.json',
        'styles.css',
      ];

      const stats = service.getFileTypeStatistics(files);

      expect(stats[FileType.BACKEND]).toBe(1);
      expect(stats[FileType.TEST]).toBe(1);
      expect(stats[FileType.DOCS]).toBe(1);
      expect(stats[FileType.CONFIG]).toBe(1);
      expect(stats[FileType.FRONTEND]).toBe(1);
      expect(stats[FileType.OTHER]).toBe(0);
    });
  });
});
