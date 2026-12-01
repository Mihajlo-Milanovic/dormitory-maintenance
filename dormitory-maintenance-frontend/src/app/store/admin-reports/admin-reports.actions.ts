import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Report } from '@models/report/report.model';
import { ReportSeverity } from '@models/report/report-severity.model';

export const AdminReportsActions = createActionGroup({
  source: 'Admin Reports',
  events: {
    'Load Reports': emptyProps(),
    'Load Reports Success': props<{ reports: Report[] }>(),
    'Load Reports Failure': props<{ error: string }>(),

    'Update Severity': props<{ reportId: string; severity: ReportSeverity; comment?: string }>(),
    'Update Severity Success': props<{ report: Report }>(),
    'Update Severity Failure': props<{ reportId: string; error: string }>(),

    'Reassign Report': props<{ reportId: string; janitorId: string }>(),
    'Reassign Report Success': props<{ report: Report }>(),
    'Reassign Report Failure': props<{ reportId: string; error: string }>(),
  },
});
