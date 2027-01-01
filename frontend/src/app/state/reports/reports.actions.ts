import type {
  AssignJob,
  AvailableJanitor,
  CancelReport,
  ChangeCategory,
  ChangeSeverity,
  CreateReport,
  JobStep,
  ReportDetails,
  ReportList,
  ReportQuery,
  RequestSupplies,
  SetEstimate,
  UpdateReport,
} from '@dormitory/shared';
import { createActionGroup, props } from '@ngrx/store';
import type { ErrorText, ServerError } from '../../core/api-error';

export const ReportsActions = createActionGroup({
  source: 'Reports',
  events: {
    'Load List': props<{ query: ReportQuery }>(),
    'List Loaded': props<{ list: ReportList }>(),
    'Load List Failed': props<{ error: ErrorText }>(),

    'Load Report': props<{ id: string }>(),
    'Report Loaded': props<{ report: ReportDetails }>(),
    'Load Report Failed': props<{ error: ErrorText }>(),

    /** Sent by the form. `Saved` opens the details, and the form shows the errors. */
    Create: props<{ data: CreateReport }>(),
    Update: props<{ id: string; data: UpdateReport }>(),
    'Request Supplies': props<{ id: string; data: RequestSupplies }>(),
    Saved: props<{ report: ReportDetails }>(),
    'Save Failed': props<{ error: ServerError }>(),
    /** The form no longer fits the state of the report, so its details are opened. */
    'Edit Refused': props<{ id: string; error: ErrorText }>(),

    Cancel: props<{ id: string } & CancelReport>(),
    'Change Severity': props<{ id: string } & ChangeSeverity>(),
    'Change Category': props<{ id: string } & ChangeCategory>(),
    /** The work of a janitor. `Start` also continues a job. */
    Accept: props<{ id: string } & JobStep>(),
    Start: props<{ id: string } & JobStep>(),
    Finish: props<{ id: string } & JobStep>(),
    'Set Estimate': props<{ id: string } & SetEstimate>(),
    /** Gives the job to a janitor, and takes it from whoever has it. */
    Assign: props<{ id: string } & AssignJob>(),
    Changed: props<{ report: ReportDetails }>(),
    /** With `outdated`, the page shows an old state, so the report is loaded again. */
    'Change Failed': props<{ id: string; error: ErrorText; outdated: boolean }>(),
    /** Who can get the job. Loaded when the dialog opens. */
    'Load Janitors': props<{ id: string }>(),
    'Janitors Loaded': props<{ janitors: AvailableJanitor[] }>(),
    'Load Janitors Failed': props<{ id: string; error: ErrorText; outdated: boolean }>(),
    /** Another janitor was faster, so the waiting reports are opened. */
    'Job Taken': props<{ error: ErrorText }>(),
  },
});
