import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MailModule } from '../mail/mail.module.js';
import { MaintenanceModule } from '../maintenance/maintenance.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { AccountCreator } from './account-creator.js';
import { AccountsController } from './accounts.controller.js';
import { AccountsService } from './accounts.service.js';
import { DeactivationService } from './deactivation.service.js';
import { ImportService } from './import/import.service.js';
import { MeController } from './me.controller.js';

@Module({
  imports: [AuthModule, MailModule, MaintenanceModule, RoomsModule],
  controllers: [AccountsController, MeController],
  providers: [AccountCreator, AccountsService, DeactivationService, ImportService],
})
export class AccountsModule {}
