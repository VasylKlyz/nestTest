import { Injectable } from '@nestjs/common';
import { EventSourceKind, Prisma } from '@prisma/client';
import { IncomingHttpHeaders } from 'http';
import { PrismaService } from '../persistence/prisma.service';
import { CallbackSource } from './callback-source.enum';
import { WebhookCallbackDto } from './dto/webhook-callback.dto';

export interface StoreCallbackInput {
  brandId: string;
  provider: string;
  source: CallbackSource;
  idempotencyKey: string;
  body: WebhookCallbackDto;
  headers: IncomingHttpHeaders;
}

export interface StoreCallbackResult {
  accepted: true;
  duplicate: boolean;
  rawEventId: string | null;
}

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

@Injectable()
export class CallbacksService {
  constructor(private readonly prisma: PrismaService) {}

  async storeCallback(input: StoreCallbackInput): Promise<StoreCallbackResult> {
    const sourceKind = this.toEventSourceKind(input.source);
    const provider = input.provider.toLowerCase();

    try {
      const rawEvent = await this.prisma.$transaction(async (tx) => {
        const createdRawEvent = await tx.rawEvent.create({
          data: {
            brandId: input.brandId,
            sourceKind,
            provider,
            externalEventId: input.body.eventId,
            idempotencyKey: input.idempotencyKey,
            payload: input.body as unknown as Prisma.InputJsonValue,
            headers: this.pickSafeHeaders(input.headers),
            status: 'RECEIVED',
          },
        });

        await tx.idempotencyKey.create({
          data: {
            brandId: input.brandId,
            sourceKind,
            provider,
            key: input.idempotencyKey,
            rawEventId: createdRawEvent.id,
          },
        });

        return createdRawEvent;
      });

      return {
        accepted: true,
        duplicate: false,
        rawEventId: rawEvent.id,
      };
    } catch (error: unknown) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        const existing = await this.prisma.rawEvent.findUnique({
          where: {
            brandId_sourceKind_provider_idempotencyKey: {
              brandId: input.brandId,
              sourceKind,
              provider,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });

        return {
          accepted: true,
          duplicate: true,
          rawEventId: existing?.id ?? null,
        };
      }

      throw error;
    }
  }

  private toEventSourceKind(source: CallbackSource): EventSourceKind {
    return source === CallbackSource.PSP
      ? EventSourceKind.PSP
      : EventSourceKind.GSP;
  }

  private pickSafeHeaders(headers: IncomingHttpHeaders): Prisma.InputJsonValue {
    return {
      'x-request-id': headers['x-request-id'],
      'x-idempotency-key': headers['x-idempotency-key'],
      'user-agent': headers['user-agent'],
    };
  }
}
