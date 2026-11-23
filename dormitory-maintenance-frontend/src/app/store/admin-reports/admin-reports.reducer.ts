import { createReducer, on } from '@ngrx/store';
import { AdminReportsActions } from './admin-reports.actions';
import { initialAdminReportsState } from './admin-reports.state';

export const adminReportsReducer = createReducer(
  initialAdminReportsState,
  on(AdminReportsActions.loadReports, (state) => ({ ...state, loading: true, error: null })),
  on(AdminReportsActions.loadReportsSuccess, (state, { reports }) => ({
    ...state,
    reports,
    loading: false,
  })),
  on(AdminReportsActions.loadReportsFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error,
  })),
  on(AdminReportsActions.updateSeverity, AdminReportsActions.reassignReport, (state, action) => ({
    ...state,
    savingIds: state.savingIds.includes(action.reportId)
      ? state.savingIds
      : [...state.savingIds, action.reportId],
    mutationError: null,
  })),
  on(
    AdminReportsActions.updateSeveritySuccess,
    AdminReportsActions.reassignReportSuccess,
    (state, { report }) => ({
      ...state,
      reports: state.reports.map((r) => (r.id === report.id ? report : r)),
      savingIds: state.savingIds.filter((id) => id !== report.id),
    }),
  ),
  on(
    AdminReportsActions.updateSeverityFailure,
    AdminReportsActions.reassignReportFailure,
    (state, { reportId, error }) => ({
      ...state,
      savingIds: state.savingIds.filter((id) => id !== reportId),
      mutationError: error,
    }),
  ),
);
