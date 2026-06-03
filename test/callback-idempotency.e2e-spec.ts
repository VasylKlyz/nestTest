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

describe('Callback idempotency e2e', () => {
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('deduplicates repeated PSP callbacks for the same brand/provider/key', async () => {
    const body = {
      eventId: 'evt_123',
      eventType: 'payment.succeeded',
      payload: {
        amount: 1000,
        currency: 'EUR',
      },
    };

    const first = await request(httpServer(app))
      .post('/webhooks/psp/stripe')
      .set('x-brand-id', 'brandA')
      .set('x-idempotency-key', 'idem_123')
      .send(body)
      .expect(201);

    const firstBody = responseBody(first);
    expect(firstBody.duplicate).toBe(false);

    const second = await request(httpServer(app))
      .post('/webhooks/psp/stripe')
      .set('x-brand-id', 'brandA')
      .set('x-idempotency-key', 'idem_123')
      .send(body)
      .expect(201);

    expect(responseBody(second)).toMatchObject({
      accepted: true,
      duplicate: true,
      rawEventId: firstBody.rawEventId,
    });

    const events = await prisma.rawEvent.findMany({
      where: {
        brandId: 'brandA',
        sourceKind: 'PSP',
        provider: 'stripe',
        idempotencyKey: 'idem_123',
      },
    });

    expect(events).toHaveLength(1);
  });

  it('rejects malformed webhook payloads without writing a raw event', async () => {
    await request(httpServer(app))
      .post('/webhooks/gsp/game-provider-a')
      .set('x-brand-id', 'brandA')
      .send({
        payload: {
          roundId: 'round_1',
        },
      })
      .expect(400);

    await expect(prisma.rawEvent.count()).resolves.toBe(0);
  });
});
