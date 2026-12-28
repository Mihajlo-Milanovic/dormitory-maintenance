import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ReportHistory } from './report-history.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  imports: [NotificationsModule],
  controllers: [ReportsController],
  providers: [ReportHistory, ReportsService],
})
export class MaintenanceModule {}
