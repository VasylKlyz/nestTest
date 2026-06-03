import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PersistenceModule } from './persistence/persistence.module';
import { IdentityModule } from './identity/identity.module';
import { CallbacksModule } from './callbacks/callbacks.module';
import { RequestIdMiddleware } from './common/logging/request-id.middleware';

@Module({
  imports: [PersistenceModule, IdentityModule, CallbacksModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
