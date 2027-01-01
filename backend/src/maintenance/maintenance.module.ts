import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AssignmentsController } from './assignments.controller.js';
import { AssignmentsService } from './assignments.service.js';
import { JobChanges } from './job-changes.js';
import { JobHandoverService } from './job-handover.service.js';
import { JobsController } from './jobs.controller.js';
import { JobsService } from './jobs.service.js';
import { ReportHistory } from './report-history.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { SupplyRequestsController } from './supply-requests.controller.js';
import { SupplyRequestsService } from './supply-requests.service.js';

@Module({
  imports: [NotificationsModule],
  controllers: [ReportsController, JobsController, AssignmentsController, SupplyRequestsController],
  providers: [
    ReportHistory,
    ReportsService,
    JobChanges,
    JobsService,
    AssignmentsService,
    JobHandoverService,
    SupplyRequestsService,
  ],
  exports: [JobHandoverService],
})
export class MaintenanceModule {}
