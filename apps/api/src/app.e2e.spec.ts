import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from './app.module';
import { PrismaService } from './common/prisma/prisma.service';

describe('EcoTrack API Integration & Security Suite', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let studentToken = '';
  let adminToken = '';
  let riverfrontAdminToken = '';
  let partnerToken = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    // Authenticate demo personas
    const login = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'EcoDemo!2026' })
        .expect(200);
      return res.body.accessToken as string;
    };

    studentToken = await login('student@greenvalley.edu');
    adminToken = await login('admin@greenvalley.edu');
    riverfrontAdminToken = await login('admin@riverfront.edu');
    partnerToken = await login('partner@cleanearth.org');
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health reports database and postgis up', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.services.database).toBe('up');
    expect(res.body.services.postgis).toBe('up');
  });

  it('enforces auth guard on private endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/consumption').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);
  });

  it('enforces RBAC: student cannot access admin or partner endpoints', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/collections')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(403);
  });

  it('enforces strict cross-institution tenant isolation', async () => {
    const gv = await prisma.institution.findUnique({ where: { slug: 'green-valley-institute' } });
    expect(gv).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/api/v1/analytics/institution?institutionId=${gv!.id}`)
      .set('Authorization', `Bearer ${riverfrontAdminToken}`)
      .expect(403);
  });

  it('rejects invalid consumption inputs and future dates', async () => {
    const products = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    const productId = products.body[0].id;

    await request(app.getHttpServer())
      .post('/api/v1/consumption')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        productId,
        quantity: 0,
        consumedAt: new Date().toISOString(),
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/consumption')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        productId,
        quantity: 2,
        consumedAt: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(400);
  });

  it('supports consumption logging, recommendation ranking, and CSV/PDF export', async () => {
    const products = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);

    const logRes = await request(app.getHttpServer())
      .post('/api/v1/consumption')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        productId: products.body[0].id,
        quantity: 2,
        consumedAt: new Date().toISOString(),
        notes: 'Integration test log',
      })
      .expect(201);

    expect(logRes.body.totalWeightGrams).toBeCloseTo(
      products.body[0].estimatedWeightGrams * 2,
      1,
    );

    const recs = await request(app.getHttpServer())
      .get('/api/v1/alternatives/recommendations')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(Array.isArray(recs.body.recommendations)).toBe(true);

    // Clean up created test log
    await request(app.getHttpServer())
      .delete(`/api/v1/consumption/${logRes.body.id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);

    const csvRes = await request(app.getHttpServer())
      .get('/api/v1/analytics/export/csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRes.text).toContain('Green Valley Institute of Technology');

    const pdfRes = await request(app.getHttpServer())
      .get('/api/v1/analytics/export/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('blocks malicious non-image file uploads', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/uploads/image')
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('not-a-valid-jpeg-binary'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
  });

  it('prevents partner from self-verifying a collection', async () => {
    const partnerCols = await request(app.getHttpServer())
      .get('/api/v1/collections')
      .set('Authorization', `Bearer ${partnerToken}`)
      .expect(200);

    if (partnerCols.body.length > 0) {
      await request(app.getHttpServer())
        .patch(`/api/v1/collections/${partnerCols.body[0].id}/status`)
        .set('Authorization', `Bearer ${partnerToken}`)
        .send({ status: 'VERIFIED' })
        .expect(403);
    }
  });
});
