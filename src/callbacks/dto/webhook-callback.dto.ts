import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export class WebhookCallbackDto {
  @ApiProperty({
    description:
      'Provider event identifier. Used as the fallback idempotency key.',
    example: 'evt_01JZ8N9R6W3Q4P5Q2K3M4N5P6R',
  })
  @IsString()
  @IsNotEmpty()
  eventId!: string;

  @ApiPropertyOptional({
    description: 'Provider event name or type.',
    example: 'payment.succeeded',
  })
  @IsOptional()
  @IsString()
  eventType?: string;

  @ApiProperty({
    description: 'Provider-specific callback payload. Stored as raw JSON.',
    type: 'object',
    additionalProperties: true,
    example: {
      amount: 4999,
      currency: 'EUR',
      status: 'succeeded',
      customerId: 'cus_12345',
    },
  })
  @IsObject()
  payload!: Record<string, unknown>;
}
