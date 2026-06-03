import { Body, Controller, Headers, Param, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { BrandIdPipe } from '../common/tenant/brand-id.pipe';
import { CallbackSource } from './callback-source.enum';
import { CallbacksService } from './callbacks.service';
import { CallbackProviderParamDto } from './dto/callback-provider-param.dto';
import { WebhookCallbackDto } from './dto/webhook-callback.dto';

const brandHeaderDocs = {
  name: 'x-brand-id',
  required: true,
  description: 'Brand/tenant id that scopes the callback.',
  schema: {
    type: 'string',
    pattern: '^[a-zA-Z0-9_-]{2,64}$',
  },
  example: 'acme-eu',
};

const idempotencyHeaderDocs = {
  name: 'x-idempotency-key',
  required: false,
  description: 'Optional idempotency key. If omitted, eventId is used.',
  schema: {
    type: 'string',
  },
  example: 'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
};

const callbackResponseSchema = {
  type: 'object',
  properties: {
    accepted: {
      type: 'boolean',
      example: true,
    },
    duplicate: {
      type: 'boolean',
      example: false,
    },
    rawEventId: {
      type: 'string',
      nullable: true,
      example: 'e4a3f3f0-21d0-42f0-9bd4-f7fdc2af2822',
    },
  },
};

const pspCallbackExample = {
  eventId: 'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
  eventType: 'payment.succeeded',
  payload: {
    amount: 4999,
    currency: 'EUR',
    status: 'succeeded',
    customerId: 'cus_12345',
  },
};

const gspCallbackExample = {
  eventId: 'round_01JZ8NA51F7AP2G9V9QZG7M2QX',
  eventType: 'round.completed',
  payload: {
    playerId: 'player_42',
    gameId: 'space-adventure',
    roundId: 'round_12345',
    winAmount: 1250,
    currency: 'EUR',
  },
};

@ApiTags('Callbacks')
@Controller('/webhooks')
export class CallbacksController {
  private readonly brandIdPipe = new BrandIdPipe();

  constructor(private readonly callbacksService: CallbacksService) {}

  @ApiOperation({
    summary: 'Receive PSP callback',
    description:
      'Stores a payment service provider event with tenant-safe idempotency.',
  })
  @ApiParam({
    name: 'provider',
    required: true,
    description: 'Payment provider key from the URL.',
    example: 'stripe',
    schema: {
      type: 'string',
      pattern: '^[a-zA-Z0-9_-]{2,64}$',
      minLength: 2,
      maxLength: 64,
      example: 'stripe',
    },
  })
  @ApiHeader(brandHeaderDocs)
  @ApiHeader(idempotencyHeaderDocs)
  @ApiBody({
    type: WebhookCallbackDto,
    examples: {
      pspPayment: {
        summary: 'PSP payment succeeded',
        value: pspCallbackExample,
      },
    },
  })
  @ApiCreatedResponse({
    description:
      'Callback accepted. duplicate=true means the idempotency key was already stored.',
    schema: callbackResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'Header, provider, or JSON body validation failed.',
  })
  @Post('/psp/:provider')
  handlePspCallback(
    @Param() params: CallbackProviderParamDto,
    @Headers('x-brand-id') brandIdHeader: string | undefined,
    @Headers('x-idempotency-key') idempotencyKey: string | undefined,
    @Body() body: WebhookCallbackDto,
    @Req() req: Request,
  ) {
    const brandId = this.brandIdPipe.transform(brandIdHeader);

    return this.callbacksService.storeCallback({
      brandId,
      provider: params.provider,
      source: CallbackSource.PSP,
      idempotencyKey: idempotencyKey?.trim() || body.eventId,
      body,
      headers: req.headers,
    });
  }

  @ApiOperation({
    summary: 'Receive GSP callback',
    description:
      'Stores a game service provider event with tenant-safe idempotency.',
  })
  @ApiParam({
    name: 'provider',
    required: true,
    description: 'Game provider key from the URL.',
    example: 'game-provider-a',
    schema: {
      type: 'string',
      pattern: '^[a-zA-Z0-9_-]{2,64}$',
      minLength: 2,
      maxLength: 64,
      example: 'game-provider-a',
    },
  })
  @ApiHeader(brandHeaderDocs)
  @ApiHeader(idempotencyHeaderDocs)
  @ApiBody({
    type: WebhookCallbackDto,
    examples: {
      gspRound: {
        summary: 'GSP round completed',
        value: gspCallbackExample,
      },
    },
  })
  @ApiCreatedResponse({
    description:
      'Callback accepted. duplicate=true means the idempotency key was already stored.',
    schema: callbackResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'Header, provider, or JSON body validation failed.',
  })
  @Post('/gsp/:provider')
  handleGspCallback(
    @Param() params: CallbackProviderParamDto,
    @Headers('x-brand-id') brandIdHeader: string | undefined,
    @Headers('x-idempotency-key') idempotencyKey: string | undefined,
    @Body() body: WebhookCallbackDto,
    @Req() req: Request,
  ) {
    const brandId = this.brandIdPipe.transform(brandIdHeader);

    return this.callbacksService.storeCallback({
      brandId,
      provider: params.provider,
      source: CallbackSource.GSP,
      idempotencyKey: idempotencyKey?.trim() || body.eventId,
      body,
      headers: req.headers,
    });
  }
}
