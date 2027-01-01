import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { ReportsState } from './reports.reducer';

export const REPORTS_FEATURE = 'reports';

const selectReports = createFeatureSelector<ReportsState>(REPORTS_FEATURE);

export const selectReportView = createSelector(selectReports, ({ view }) => view);
export const selectReportList = createSelector(selectReports, ({ list }) => list);
export const selectReportListLoading = createSelector(
  selectReports,
  ({ listLoading }) => listLoading,
);
export const selectReportListError = createSelector(selectReports, ({ listError }) => listError);

export const selectReport = createSelector(selectReports, ({ report }) => report);
export const selectReportLoading = createSelector(
  selectReports,
  ({ reportLoading }) => reportLoading,
);
export const selectReportError = createSelector(selectReports, ({ reportError }) => reportError);
export const selectReportChanging = createSelector(selectReports, ({ changing }) => changing);

export const selectAvailableJanitors = createSelector(selectReports, ({ janitors }) => janitors);
export const selectAvailableJanitorsError = createSelector(
  selectReports,
  ({ janitorsError }) => janitorsError,
);
