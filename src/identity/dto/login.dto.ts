import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Tenant or brand identifier for the user account.',
    example: 'acme-eu',
  })
  @IsString()
  @IsNotEmpty()
  brandId!: string;

  @ApiProperty({
    description: 'Email address registered for this brand.',
    example: 'owner@acme.example',
    format: 'email',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Account password.',
    example: 'Str0ngPass!',
    format: 'password',
    writeOnly: true,
  })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
