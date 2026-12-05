import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { CreateReportRequest } from '@models/report/create-report-request.model';
import { ReportQuery } from '@models/report/report-query.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';
import { Report } from '@models/report/report.model';

export const ReportsActions = createActionGroup({
  source: 'Reports',
  events: {
    'Load Reports': props<{ query?: ReportQuery }>(),
    'Load Reports Success': props<{
      reports: Report[];
      total: number;
      page: number;
      pageSize: number;
      userId?: string;
    }>(),
    'Load Reports Failure': props<{ error: string }>(),

    'Load Active Job': emptyProps(),
    'Load Active Job Success': props<{ report: Report | null; userId?: string }>(),
    'Load Active Job Failure': props<{ error: string }>(),

    'Load Report': props<{ id: string; refresh?: boolean }>(),
    'Load Report Success': props<{ report: Report; userId?: string }>(),
    'Load Report Failure': props<{ id: string; error: string }>(),

    'Create Report': props<{ request: CreateReportRequest }>(),
    'Create Report Success': props<{ report: Report; userId?: string }>(),
    'Create Report Failure': props<{ error: string }>(),

    'Edit Report': props<{ id: string; changes: Partial<CreateReportRequest> }>(),
    'Edit Report Success': props<{ report: Report; userId?: string }>(),
    'Edit Report Failure': props<{ id: string; error: string }>(),

    'Cancel Report': props<{ id: string }>(),
    'Cancel Report Success': props<{ report: Report; userId?: string }>(),
    'Cancel Report Failure': props<{ id: string; error: string }>(),

    'Accept Report': props<{ id: string }>(),
    'Accept Report Success': props<{ report: Report; userId?: string }>(),
    'Accept Report Failure': props<{ id: string; error: string }>(),

    'Update Severity': props<{ id: string; severity: ReportSeverity; comment?: string }>(),
    'Update Severity Success': props<{ report: Report; userId?: string }>(),
    'Update Severity Failure': props<{ id: string; error: string }>(),

    'Update Report Status': props<{ id: string; status: ReportStatus; comment?: string }>(),
    'Update Report Status Success': props<{ report: Report; userId?: string }>(),
    'Update Report Status Failure': props<{ id: string; error: string }>(),

    'Reassign Report': props<{ id: string; janitorId?: string; comment?: string }>(),
    'Reassign Report Success': props<{ report: Report; userId?: string }>(),
    'Reassign Report Failure': props<{ id: string; error: string }>(),

    'Set Time Estimate': props<{ id: string; minutes: number; justification?: string }>(),
    'Set Time Estimate Success': props<{ report: Report; userId?: string }>(),
    'Set Time Estimate Failure': props<{ id: string; error: string }>(),

    'Update Job Status': props<{ id: string; status: ReportStatus; comment?: string }>(),
    'Update Job Status Success': props<{ report: Report; userId?: string }>(),
    'Update Job Status Failure': props<{ id: string; error: string }>(),

    'Resume Report': props<{ id: string }>(),
    'Resume Report Success': props<{ report: Report; userId?: string }>(),
    'Resume Report Failure': props<{ id: string; error: string }>(),

    'Reset Reports': emptyProps(),
  },
});
