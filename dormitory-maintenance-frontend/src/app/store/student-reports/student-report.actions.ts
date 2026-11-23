import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Report, CreateReportRequest } from '@models/report.model';

export const StudentReportActions = createActionGroup({
  source: 'Student Report',
  events: {
    LoadReports: emptyProps(),
    LoadReportsSuccess: props<{ reports: Report[] }>(),
    LoadReportsFailure: props<{ error: string }>(),

    LoadReportDetail: props<{ id: string }>(),
    LoadReportDetailSuccess: props<{ report: Report }>(),
    LoadReportDetailFailure: props<{ error: string }>(),

    CreateReport: props<{ payload: CreateReportRequest }>(),
    CreateReportSuccess: props<{ report: Report }>(),
    CreateReportFailure: props<{ error: string }>(),

    CancelReport: props<{ id: string }>(),
    CancelReportSuccess: props<{ report: Report }>(),
    CancelReportFailure: props<{ error: string }>(),
  },
});
