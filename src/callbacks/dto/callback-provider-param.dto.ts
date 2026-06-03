import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class CallbackProviderParamDto {
  @ApiProperty({
    description: 'External PSP/GSP provider key from the request path.',
    example: 'stripe',
    pattern: '^[a-zA-Z0-9_-]{2,64}$',
    minLength: 2,
    maxLength: 64,
  })
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{2,64}$/)
  provider!: string;
}
