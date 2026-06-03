import { Module } from '@nestjs/common';
import { SessionAuthGuard } from '../common/security/session-auth.guard';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';

@Module({
  controllers: [IdentityController],
  providers: [IdentityService, SessionAuthGuard],
  exports: [IdentityService],
})
export class IdentityModule {}
