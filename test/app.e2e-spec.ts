import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Response } from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/errors/http-exception.filter';
import { PrismaService } from '../src/persistence/prisma.service';

type TestServer = Parameters<typeof request>[0];

function httpServer(app: INestApplication): TestServer {
  const server: unknown = app.getHttpServer();

  return server as TestServer;
}

function responseBody(response: Response): Record<string, unknown> {
  const body: unknown = response.body;

  if (typeof body !== 'object' || body === null) {
    return {};
  }

  return body as Record<string, unknown>;
}

function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string`);
  }

  return value;
}

describe('Identity e2e', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.idempotencyKey.deleteMany();
    await prisma.rawEvent.deleteMany();
    await prisma.session.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, logs in, and returns the current profile', async () => {
    const registerResponse = await request(httpServer(app))
      .post('/auth/register')
      .send({
        brandId: 'brandA',
        email: 'test@example.com',
        password: 'password123',
      })
      .expect(201);

    const registerBody = responseBody(registerResponse);
    expect(registerBody.accessToken).toEqual(expect.any(String));

    const loginResponse = await request(httpServer(app))
      .post('/auth/login')
      .send({
        brandId: 'brandA',
        email: 'test@example.com',
        password: 'password123',
      })
      .expect(201);

    const loginBody = responseBody(loginResponse);
    const token = requireString(loginBody.accessToken, 'accessToken');

    const profileResponse = await request(httpServer(app))
      .get('/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(responseBody(profileResponse)).toMatchObject({
      brandId: 'brandA',
      email: 'test@example.com',
    });
  });
});
