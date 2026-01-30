import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';

/**
 * End-to-End Tests for Bitacoras Flow
 * Tests the complete flow: Git → AI → Bitácoras → Export
 */
describe('Bitacoras E2E Tests', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let projectId: string;
  let developerId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);
  });

  afterAll(async () => {
    if (dataSource) {
      await dataSource.destroy();
    }
    await app.close();
  });

  describe('Setup: Create test data', () => {
    it('should create a test project', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/projects')
        .send({
          name: 'E2E Test Project',
          description: 'Project for end-to-end testing',
          repositoryUrl: 'https://github.com/test/e2e-project',
          localPath: './test-repo',
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('E2E Test Project');
      projectId = response.body.id;
    });

    it('should create a test developer', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/developers')
        .send({
          name: 'John Doe',
          email: 'john.doe@example.com',
          gitIdentities: [
            { type: 'email', value: 'john.doe@example.com' },
            { type: 'name', value: 'John Doe' },
          ],
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('John Doe');
      developerId = response.body.id;
    });
  });

  describe('Health Check', () => {
    it('/health (GET) should return OK', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect((res) => {
          expect(res.body.status).toBe('ok');
        });
    });
  });

  describe('Projects API', () => {
    it('/api/v1/projects (GET) should return all projects', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/projects')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('/api/v1/projects/:id (GET) should return project by id', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/projects/${projectId}`)
        .expect(200);

      expect(response.body.id).toBe(projectId);
      expect(response.body.name).toBe('E2E Test Project');
    });
  });

  describe('Developers API', () => {
    it('/api/v1/developers (GET) should return all developers', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/developers')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it('/api/v1/developers/:id (GET) should return developer by id', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/developers/${developerId}`)
        .expect(200);

      expect(response.body.id).toBe(developerId);
      expect(response.body.name).toBe('John Doe');
    });
  });

  describe('Bitacoras Generation Flow (Integration)', () => {
    it('should generate bitacoras for a project and developer', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const response = await request(app.getHttpServer())
        .post('/api/v1/bitacoras/generate')
        .send({
          projectId,
          developerId,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        })
        .expect(201);

      expect(response.body).toHaveProperty('generated');
      expect(response.body).toHaveProperty('failed');
      expect(response.body).toHaveProperty('summary');
      
      // Should have some activities (even if mocked)
      expect(typeof response.body.generated).toBe('number');
      expect(typeof response.body.failed).toBe('number');
    }, 60000); // 60 second timeout for AI processing

    it('should retrieve generated bitacoras', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/bitacoras')
        .query({
          projectId,
          developerId,
        })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should filter bitacoras by date range', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/bitacoras')
        .query({
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      
      // Verify dates are within range
      response.body.forEach((activity: any) => {
        const activityDate = new Date(activity.date);
        expect(activityDate >= new Date('2024-01-01')).toBe(true);
        expect(activityDate <= new Date('2024-01-31')).toBe(true);
      });
    });
  });

  describe('Bitacoras Export', () => {
    it('should export bitacoras to Excel format', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/bitacoras/export/xlsx')
        .query({
          projectId,
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      expect(response.headers['content-type']).toContain('spreadsheet');
      expect(response.body).toBeDefined();
    });

    it('should export bitacoras to CSV format', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/bitacoras/export/csv')
        .query({
          developerId,
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      expect(response.headers['content-type']).toContain('text/csv');
      expect(typeof response.text).toBe('string');
      expect(response.text.length).toBeGreaterThan(0);
    });
  });

  describe('CRUD Operations', () => {
    let activityId: string;

    it('should create a manual activity', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/bitacoras')
        .send({
          date: new Date().toISOString(),
          developerId,
          projectId,
          activityType: 'Backend',
          description: 'Manual test activity',
          hours: 2.5,
          aiGenerated: false,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.description).toBe('Manual test activity');
      expect(response.body.hours).toBe(2.5);
      activityId = response.body.id;
    });

    it('should update an activity', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/bitacoras/${activityId}`)
        .send({
          description: 'Updated test activity',
          hours: 3.0,
        })
        .expect(200);

      expect(response.body.description).toBe('Updated test activity');
      expect(response.body.hours).toBe(3.0);
    });

    it('should delete an activity', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/bitacoras/${activityId}`)
        .expect(200);

      // Verify it's deleted
      await request(app.getHttpServer())
        .get(`/api/v1/bitacoras/${activityId}`)
        .expect(404);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for non-existent project', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/projects/99999999-9999-9999-9999-999999999999')
        .expect(404);
    });

    it('should return 404 for non-existent developer', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/developers/99999999-9999-9999-9999-999999999999')
        .expect(404);
    });

    it('should return 400 for invalid date format', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/bitacoras/generate')
        .send({
          projectId,
          developerId,
          startDate: 'invalid-date',
          endDate: '2024-01-31',
        })
        .expect(400);
    });

    it('should handle missing required fields', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/bitacoras')
        .send({
          description: 'Missing required fields',
        })
        .expect(400);
    });
  });

  describe('Cleanup: Remove test data', () => {
    it('should delete test developer', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/developers/${developerId}`)
        .expect(200);
    });

    it('should delete test project', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/projects/${projectId}`)
        .expect(200);
    });
  });
});
