import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentSession } from '../common/decorators/current-session.decorator';
import { SessionAuthGuard } from '../common/security/session-auth.guard';
import type { CurrentSessionData } from '../common/security/session-auth.guard';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { IdentityService } from './identity.service';

const authRequestExample = {
  brandId: 'acme-eu',
  email: 'owner@acme.example',
  password: 'Str0ngPass!',
};

const authResponseSchema = {
  type: 'object',
  properties: {
    accessToken: {
      type: 'string',
      example: 'VSa4Hn0iYpVnHc6l3wZk8u0kmhIJw3gGdO8bL1jJmGQ',
    },
    expiresAt: {
      type: 'string',
      format: 'date-time',
      example: '2026-06-04T10:30:00.000Z',
    },
    user: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          format: 'uuid',
          example: '7c54d0e4-4e7f-4ef7-9d42-9fdb9f98bb1f',
        },
        brandId: {
          type: 'string',
          example: 'acme-eu',
        },
        email: {
          type: 'string',
          format: 'email',
          example: 'owner@acme.example',
        },
      },
    },
  },
};

const profileResponseSchema = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      format: 'uuid',
      example: '7c54d0e4-4e7f-4ef7-9d42-9fdb9f98bb1f',
    },
    brandId: {
      type: 'string',
      example: 'acme-eu',
    },
    email: {
      type: 'string',
      format: 'email',
      example: 'owner@acme.example',
    },
  },
};

@ApiTags('Identity')
@Controller()
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @ApiOperation({
    summary: 'Register a user',
    description:
      'Creates a brand-scoped user and returns a bearer token session.',
  })
  @ApiBody({
    type: RegisterDto,
    examples: {
      newUser: {
        summary: 'New user for a brand',
        value: authRequestExample,
      },
    },
  })
  @ApiCreatedResponse({
    description: 'User registered and session token created.',
    schema: authResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed for one or more request fields.',
  })
  @ApiConflictResponse({
    description: 'A user with this email already exists for the brand.',
  })
  @Post('/auth/register')
  register(@Body() dto: RegisterDto) {
    return this.identityService.register(dto);
  }

  @ApiOperation({
    summary: 'Log in',
    description: 'Creates a new bearer token session for an existing user.',
  })
  @ApiBody({
    type: LoginDto,
    examples: {
      existingUser: {
        summary: 'Existing user credentials',
        value: authRequestExample,
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Session token created.',
    schema: authResponseSchema,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed for one or more request fields.',
  })
  @ApiUnauthorizedResponse({
    description: 'Credentials are invalid.',
  })
  @Post('/auth/login')
  login(@Body() dto: LoginDto) {
    return this.identityService.login(dto);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current profile',
    description:
      'Returns the user represented by the Authorization bearer token.',
  })
  @ApiOkResponse({
    description: 'Current authenticated user profile.',
    schema: profileResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'Bearer token is missing, invalid, or expired.',
  })
  @UseGuards(SessionAuthGuard)
  @Get('/profile/me')
  me(@CurrentSession() session: CurrentSessionData) {
    return {
      id: session.userId,
      brandId: session.brandId,
      email: session.email,
    };
  }
}
