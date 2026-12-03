import { createReducer, on } from '@ngrx/store';
import { Report } from '@models/report/report.model';
import { ReportsActions } from './reports.actions';
import { initialReportsState, ReportsState } from './reports.state';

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

function replaceReports(state: ReportsState, reports: Report[]): ReportsState {
  const entities: Record<string, Report> = {};
  const ids: string[] = [];
  for (const report of reports) {
    if (!entities[report.id]) ids.push(report.id);
    entities[report.id] = report;
  }

  return {
    ...state,
    entities,
    ids,
    selectedReportId:
      state.selectedReportId && entities[state.selectedReportId] ? state.selectedReportId : null,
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

  on(ReportsActions.loadReports, (state) => ({
    ...state,
    listStatus: 'loading',
    listError: null,
  })),
  on(ReportsActions.loadReportsSuccess, (state, { reports, userId }) => {
    if (!isCurrentOwner(state, userId)) return state;
    return {
      ...replaceReports(state, reports),
      listStatus: 'loaded',
      ownerUserId: ownerUserId(state, userId),
    };
  }),
  on(ReportsActions.loadReportsFailure, (state, { error }) => ({
    ...state,
    listStatus: 'error',
    listError: error,
  })),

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
