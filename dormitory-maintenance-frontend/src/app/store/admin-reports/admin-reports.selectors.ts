import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AdminReportsState } from './admin-reports.state';

export const selectAdminReportsState = createFeatureSelector<AdminReportsState>('adminReports');

export const selectAllAdminReports = createSelector(selectAdminReportsState, (s) => s.reports);
export const selectAdminReportsLoading = createSelector(selectAdminReportsState, (s) => s.loading);
export const selectAdminReportsError = createSelector(selectAdminReportsState, (s) => s.error);
export const selectAdminReportsSavingIds = createSelector(
  selectAdminReportsState,
  (s) => s.savingIds,
);
export const selectAdminReportsMutationError = createSelector(
  selectAdminReportsState,
  (s) => s.mutationError,
);
