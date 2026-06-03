import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../persistence/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface AuthResult {
  accessToken: string;
  expiresAt: Date;
  user: {
    id: string;
    brandId: string;
    email: string;
  };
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
export class IdentityService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const brandId = dto.brandId.trim();
    const email = dto.email.toLowerCase();
    const passwordHash = await argon2.hash(dto.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          brandId,
          email,
          passwordHash,
        },
      });

      return this.createSession(user.id, user.brandId, user.email);
    } catch (error: unknown) {
      if (hasPrismaErrorCode(error, 'P2002')) {
        throw new ConflictException('User already exists for this brand');
      }

      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const brandId = dto.brandId.trim();
    const email = dto.email.toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: {
        brandId_email: {
          brandId,
          email,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordOk = await argon2.verify(user.passwordHash, dto.password);

    if (!passwordOk) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.createSession(user.id, user.brandId, user.email);
  }

  async validateAccessToken(accessToken: string) {
    const tokenHash = this.hashToken(accessToken);

    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    return {
      sessionId: session.id,
      userId: session.userId,
      brandId: session.brandId,
      email: session.user.email,
    };
  }

  private async createSession(
    userId: string,
    brandId: string,
    email: string,
  ): Promise<AuthResult> {
    const accessToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(accessToken);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 24);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    await this.prisma.session.create({
      data: {
        userId,
        brandId,
        tokenHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      expiresAt,
      user: {
        id: userId,
        brandId,
        email,
      },
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
