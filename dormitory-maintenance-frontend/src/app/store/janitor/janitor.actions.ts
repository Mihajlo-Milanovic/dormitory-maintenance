import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Report } from '@models/report/report.model';
import { SupplyRequest, CreateSupplyRequestDto } from '@models/supply.model';
import { ReportStatus } from '@models/report/report-status.model';

export const JanitorActions = createActionGroup({
  source: 'Janitor',
  events: {
    LoadOpenReports: emptyProps(),
    LoadOpenReportsSuccess: props<{ reports: Report[] }>(),
    LoadOpenReportsFailure: props<{ error: string }>(),

    LoadMyJobs: emptyProps(),
    LoadMyJobsSuccess: props<{ jobs: Report[] }>(),
    LoadMyJobsFailure: props<{ error: string }>(),

    LoadJobDetail: props<{ id: string }>(),
    LoadJobDetailSuccess: props<{ report: Report }>(),
    LoadJobDetailFailure: props<{ error: string }>(),

    AcceptReport: props<{ id: string }>(),
    AcceptReportSuccess: props<{ report: Report }>(),
    AcceptReportFailure: props<{ error: string }>(),

    SetTimeEstimate: props<{ id: string; minutes: number; justification?: string }>(),
    SetTimeEstimateSuccess: props<{ report: Report }>(),
    SetTimeEstimateFailure: props<{ error: string }>(),

    UpdateStatus: props<{ id: string; status: ReportStatus; comment?: string }>(),
    UpdateStatusSuccess: props<{ report: Report }>(),
    UpdateStatusFailure: props<{ error: string }>(),

    RequestSupplies: props<{ payload: CreateSupplyRequestDto }>(),
    RequestSuppliesSuccess: props<{ supplyRequest: SupplyRequest; report: Report }>(),
    RequestSuppliesFailure: props<{ error: string }>(),

    ResumeJob: props<{ id: string }>(),
    ResumeJobSuccess: props<{ report: Report }>(),
    ResumeJobFailure: props<{ error: string }>(),
  },
});
