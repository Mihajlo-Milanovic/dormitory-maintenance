import { Module } from '@nestjs/common';
import { ReportHistory } from './report-history.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  controllers: [ReportsController],
  providers: [ReportHistory, ReportsService],
})
export class MaintenanceModule {}
