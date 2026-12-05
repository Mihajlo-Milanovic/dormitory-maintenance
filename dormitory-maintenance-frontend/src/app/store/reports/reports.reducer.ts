import { createReducer, on } from '@ngrx/store';
import { Report } from '@models/report/report.model';
import { ReportFilters, ReportQuery } from '@models/report/report-query.model';
import { ReportsActions } from './reports.actions';
import {
  DEFAULT_REPORT_PAGE_SIZE,
  DEFAULT_REPORT_SORT,
  initialReportsState,
  ReportsState,
} from './reports.state';

function isCurrentOwner(state: ReportsState, userId?: string): boolean {
  return !userId || !state.ownerUserId || state.ownerUserId === userId;
}

function ownerUserId(state: ReportsState, userId?: string): string | null {
  return userId ?? state.ownerUserId;
}

function upsertReport(state: ReportsState, report: Report): ReportsState {
  return {
    ...state,
    entities: { ...state.entities, [report.id]: report },
    ids: state.ids.includes(report.id) ? state.ids : [report.id, ...state.ids],
  };
}

/** Extracts the filter portion of a query, dropping pagination/sort keys. */
function toFilters(query?: ReportQuery): ReportFilters {
  if (!query) return {};
  const { page, pageSize, sortBy, sortDir, ...filters } = query;
  return filters;
}

/**
 * Replaces the current page while keeping previously loaded entities cached
 * for detail views and mutations.
 */
function replacePage(
  state: ReportsState,
  reports: Report[],
  meta: { total: number; page: number; pageSize: number },
): ReportsState {
  const entities = { ...state.entities };
  for (const report of reports) {
    entities[report.id] = report;
  }

  return {
    ...state,
    entities,
    ids: reports.map((report) => report.id),
    selectedReportId:
      state.selectedReportId && entities[state.selectedReportId]
        ? state.selectedReportId
        : null,
    listTotal: meta.total,
    listPage: meta.page,
    listPageSize: meta.pageSize,
    listStatus: 'loaded',
  };
}

function startSaving(state: ReportsState, id: string): ReportsState {
  return {
    ...state,
    savingIds: state.savingIds.includes(id) ? state.savingIds : [...state.savingIds, id],
    mutationError: null,
  };
}

function stopSaving(state: ReportsState, id: string): ReportsState {
  return {
    ...state,
    savingIds: state.savingIds.filter((savingId) => savingId !== id),
  };
}

export const reportsReducer = createReducer(
  initialReportsState,

  on(ReportsActions.loadReports, (state, { query }) => ({
    ...state,
    listStatus: 'loading',
    listError: null,
    listPage: query?.page ?? 1,
    listPageSize: query?.pageSize ?? DEFAULT_REPORT_PAGE_SIZE,
    listSort: {
      by: query?.sortBy ?? DEFAULT_REPORT_SORT.by,
      dir: query?.sortDir ?? DEFAULT_REPORT_SORT.dir,
    },
    listFilters: toFilters(query),
  })),
  on(
    ReportsActions.loadReportsSuccess,
    (state, { reports, total, page, pageSize, userId }) => {
      if (!isCurrentOwner(state, userId)) return state;
      return {
        ...replacePage(state, reports, { total, page, pageSize }),
        ownerUserId: ownerUserId(state, userId),
      };
    },
  ),
  on(ReportsActions.loadReportsFailure, (state, { error }) => ({
    ...state,
    listStatus: 'error',
    listError: error,
  })),

  on(ReportsActions.loadActiveJobSuccess, (state, { report, userId }) => {
    if (!isCurrentOwner(state, userId)) return state;
    return {
      ...state,
      entities: report ? { ...state.entities, [report.id]: report } : state.entities,
      activeJobId: report?.id ?? null,
      ownerUserId: ownerUserId(state, userId),
    };
  }),

  on(ReportsActions.loadReport, (state) => ({
    ...state,
    detailStatus: 'loading',
    detailError: null,
  })),
  on(ReportsActions.loadReportSuccess, (state, { report, userId }) => {
    if (!isCurrentOwner(state, userId)) return state;
    return {
      ...upsertReport(state, report),
      selectedReportId: report.id,
      detailStatus: 'loaded',
      ownerUserId: ownerUserId(state, userId),
    };
  }),
  on(ReportsActions.loadReportFailure, (state, { error }) => ({
    ...state,
    detailStatus: 'error',
    detailError: error,
  })),

  on(ReportsActions.createReport, (state) => ({
    ...state,
    creating: true,
    mutationError: null,
  })),
  on(ReportsActions.createReportSuccess, (state, { report, userId }) => {
    if (!isCurrentOwner(state, userId)) return state;
    return {
      ...upsertReport(state, report),
      creating: false,
      ownerUserId: ownerUserId(state, userId),
    };
  }),
  on(ReportsActions.createReportFailure, (state, { error }) => ({
    ...state,
    creating: false,
    mutationError: error,
  })),

  on(
    ReportsActions.editReport,
    ReportsActions.cancelReport,
    ReportsActions.acceptReport,
    ReportsActions.updateSeverity,
    ReportsActions.updateReportStatus,
    ReportsActions.reassignReport,
    ReportsActions.setTimeEstimate,
    ReportsActions.updateJobStatus,
    ReportsActions.resumeReport,
    (state, action) => startSaving(state, action.id),
  ),

  on(
    ReportsActions.editReportSuccess,
    ReportsActions.cancelReportSuccess,
    ReportsActions.acceptReportSuccess,
    ReportsActions.updateSeveritySuccess,
    ReportsActions.updateReportStatusSuccess,
    ReportsActions.reassignReportSuccess,
    ReportsActions.setTimeEstimateSuccess,
    ReportsActions.updateJobStatusSuccess,
    ReportsActions.resumeReportSuccess,
    (state, { report, userId }) => {
      if (!isCurrentOwner(state, userId)) return state;
      return {
        ...upsertReport(stopSaving(state, report.id), report),
        ownerUserId: ownerUserId(state, userId),
      };
    },
  ),

  on(
    ReportsActions.editReportFailure,
    ReportsActions.cancelReportFailure,
    ReportsActions.acceptReportFailure,
    ReportsActions.updateSeverityFailure,
    ReportsActions.updateReportStatusFailure,
    ReportsActions.reassignReportFailure,
    ReportsActions.setTimeEstimateFailure,
    ReportsActions.updateJobStatusFailure,
    ReportsActions.resumeReportFailure,
    (state, { id, error }) => ({
      ...stopSaving(state, id),
      mutationError: error,
    }),
  ),

  on(ReportsActions.resetReports, () => initialReportsState),
);
