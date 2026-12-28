import { Module, type DynamicModule } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module.js';
import { AuthModule } from './auth/auth.module.js';
import { Clock } from './common/clock.js';
import { CONFIG, type ServerConfig } from './config/config.js';
import { HealthController } from './health/health.controller.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RoomsModule } from './rooms/rooms.module.js';

@Module({})
export class AppModule {
  static register(config: ServerConfig): DynamicModule {
    return {
      module: AppModule,
      global: true, // the settings and the clock are available in every module
      imports: [
        PrismaModule,
        AuthModule,
        AccountsModule,
        RoomsModule,
        NotificationsModule,
        MaintenanceModule,
      ],
      controllers: [HealthController],
      providers: [{ provide: CONFIG, useValue: config }, Clock],
      exports: [CONFIG, Clock],
    };
  }
}
