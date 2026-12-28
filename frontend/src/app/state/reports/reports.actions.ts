import type {
  CancelReport,
  ChangeCategory,
  ChangeSeverity,
  CreateReport,
  ReportDetails,
  ReportList,
  ReportQuery,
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
    Saved: props<{ report: ReportDetails }>(),
    'Save Failed': props<{ error: ServerError }>(),
    /** The report can no longer be edited, so its details are opened. */
    'Edit Refused': props<{ id: string; error: ErrorText }>(),

    Cancel: props<{ id: string } & CancelReport>(),
    'Change Severity': props<{ id: string } & ChangeSeverity>(),
    'Change Category': props<{ id: string } & ChangeCategory>(),
    Changed: props<{ report: ReportDetails }>(),
    /** With `outdated`, the page shows an old state, so the report is loaded again. */
    'Change Failed': props<{ id: string; error: ErrorText; outdated: boolean }>(),
  },
});
