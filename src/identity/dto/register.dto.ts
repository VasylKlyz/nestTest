import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    description:
      'Tenant or brand identifier. Use the same value in brand-scoped webhook headers.',
    example: 'acme-eu',
  })
  @IsString()
  @IsNotEmpty()
  brandId!: string;

  @ApiProperty({
    description: 'User email address inside the selected brand.',
    example: 'owner@acme.example',
    format: 'email',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description:
      'Plain-text password used only for registration. It is hashed before storage.',
    example: 'Str0ngPass!',
    minLength: 8,
    format: 'password',
    writeOnly: true,
  })
  @IsString()
  @MinLength(8)
  password!: string;
}
