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

describe('Tenant isolation e2e', () => {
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

  it('does not treat the same idempotency key as duplicate across brands', async () => {
    const body = {
      eventId: 'evt_shared',
      eventType: 'payment.succeeded',
      payload: {
        amount: 1000,
        currency: 'EUR',
      },
    };

    const brandA = await request(httpServer(app))
      .post('/webhooks/psp/stripe')
      .set('x-brand-id', 'brandA')
      .set('x-idempotency-key', 'same_key')
      .send(body)
      .expect(201);

    const brandB = await request(httpServer(app))
      .post('/webhooks/psp/stripe')
      .set('x-brand-id', 'brandB')
      .set('x-idempotency-key', 'same_key')
      .send(body)
      .expect(201);

    expect(responseBody(brandA).duplicate).toBe(false);
    expect(responseBody(brandB).duplicate).toBe(false);

    await expect(
      prisma.rawEvent.count({
        where: {
          sourceKind: 'PSP',
          provider: 'stripe',
          idempotencyKey: 'same_key',
        },
      }),
    ).resolves.toBe(2);
  });

  it('allows same email in different brands without leaking profile data', async () => {
    await request(httpServer(app))
      .post('/auth/register')
      .send({
        brandId: 'brandA',
        email: 'same@example.com',
        password: 'password123',
      })
      .expect(201);

    const brandBRegister = await request(httpServer(app))
      .post('/auth/register')
      .send({
        brandId: 'brandB',
        email: 'same@example.com',
        password: 'password123',
      })
      .expect(201);

    const brandBBody = responseBody(brandBRegister);
    const tokenB = requireString(brandBBody.accessToken, 'accessToken');

    const profileB = await request(httpServer(app))
      .get('/profile/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);

    expect(responseBody(profileB)).toMatchObject({
      brandId: 'brandB',
      email: 'same@example.com',
    });
  });
});
