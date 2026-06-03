import { EventSourceKind } from '@prisma/client';
import { PrismaService } from '../persistence/prisma.service';
import { CallbackSource } from './callback-source.enum';
import { CallbacksService } from './callbacks.service';

interface RawEventMock {
  id: string;
}

interface RawEventCreateArgs {
  data: Record<string, unknown>;
}

interface IdempotencyKeyCreateArgs {
  data: Record<string, unknown>;
}

interface RawEventFindUniqueArgs {
  where: {
    brandId_sourceKind_provider_idempotencyKey: {
      brandId: string;
      sourceKind: EventSourceKind;
      provider: string;
      idempotencyKey: string;
    };
  };
}

interface TransactionMock {
  rawEvent: {
    create: jest.MockedFunction<
      (args: RawEventCreateArgs) => Promise<RawEventMock>
    >;
  };
  idempotencyKey: {
    create: jest.MockedFunction<
      (args: IdempotencyKeyCreateArgs) => Promise<RawEventMock>
    >;
  };
}

interface PrismaMock {
  $transaction: jest.MockedFunction<
    (
      callback: (transaction: TransactionMock) => Promise<RawEventMock>,
    ) => Promise<RawEventMock>
  >;
  rawEvent: {
    findUnique: jest.MockedFunction<
      (args: RawEventFindUniqueArgs) => Promise<RawEventMock | null>
    >;
  };
}

describe('CallbacksService', () => {
  let service: CallbacksService;
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      rawEvent: {
        findUnique: jest.fn(),
      },
    };

    service = new CallbacksService(prisma as unknown as PrismaService);
  });

  it('stores a callback and creates its idempotency key in one transaction', async () => {
    const tx: TransactionMock = {
      rawEvent: {
        create: jest.fn(() => Promise.resolve({ id: 'raw_1' })),
      },
      idempotencyKey: {
        create: jest.fn(() => Promise.resolve({ id: 'idem_1' })),
      },
    };

    prisma.$transaction.mockImplementation((callback) => callback(tx));

    const result = await service.storeCallback({
      brandId: 'brandA',
      provider: 'Stripe',
      source: CallbackSource.PSP,
      idempotencyKey: 'idem_123',
      body: {
        eventId: 'evt_123',
        eventType: 'payment.succeeded',
        payload: { amount: 1000 },
      },
      headers: {
        'x-request-id': 'req_123',
        'x-idempotency-key': 'idem_123',
      },
    });

    expect(result).toEqual({
      accepted: true,
      duplicate: false,
      rawEventId: 'raw_1',
    });
    const rawEventCreateArgs = tx.rawEvent.create.mock.calls[0]?.[0];
    expect(rawEventCreateArgs?.data).toMatchObject({
      brandId: 'brandA',
      sourceKind: EventSourceKind.PSP,
      provider: 'stripe',
      externalEventId: 'evt_123',
      idempotencyKey: 'idem_123',
    });

    const idempotencyCreateArgs = tx.idempotencyKey.create.mock.calls[0]?.[0];
    expect(idempotencyCreateArgs?.data).toMatchObject({
      brandId: 'brandA',
      sourceKind: EventSourceKind.PSP,
      provider: 'stripe',
      key: 'idem_123',
      rawEventId: 'raw_1',
    });
  });

  it('returns duplicate when the tenant-scoped idempotency key already exists', async () => {
    prisma.$transaction.mockRejectedValue(
      Object.assign(new Error('unique violation'), { code: 'P2002' }),
    );
    prisma.rawEvent.findUnique.mockResolvedValue({ id: 'raw_existing' });

    const result = await service.storeCallback({
      brandId: 'brandA',
      provider: 'stripe',
      source: CallbackSource.PSP,
      idempotencyKey: 'idem_123',
      body: {
        eventId: 'evt_123',
        payload: { amount: 1000 },
      },
      headers: {},
    });

    expect(result).toEqual({
      accepted: true,
      duplicate: true,
      rawEventId: 'raw_existing',
    });
    const findUniqueArgs = prisma.rawEvent.findUnique.mock.calls[0]?.[0];
    expect(findUniqueArgs).toEqual({
      where: {
        brandId_sourceKind_provider_idempotencyKey: {
          brandId: 'brandA',
          sourceKind: EventSourceKind.PSP,
          provider: 'stripe',
          idempotencyKey: 'idem_123',
        },
      },
    });
  });
});
