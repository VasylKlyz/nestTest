import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { IdentityService } from '../../identity/identity.service';

export interface CurrentSessionData {
  sessionId: string;
  userId: string;
  brandId: string;
  email: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    currentSession?: CurrentSessionData;
  }
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly identityService: IdentityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const authHeader = req.header('authorization');

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }

    const token = authHeader.slice('Bearer '.length).trim();

    if (!token) {
      throw new UnauthorizedException('Missing Bearer token');
    }

    req.currentSession = await this.identityService.validateAccessToken(token);

    return true;
  }
}
