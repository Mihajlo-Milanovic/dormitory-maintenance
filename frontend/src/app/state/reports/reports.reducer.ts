import type { AvailableJanitor, ReportDetails, ReportList, ReportView } from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { ReportsActions } from './reports.actions';

export interface ReportsState {
  /** Which list was opened last. The details lead back to it. */
  view: ReportView | null;
  list: ReportList | null;
  listLoading: boolean;
  listError: ErrorText | null;
  /** The report that is open in the details or in the form. */
  report: ReportDetails | null;
  reportLoading: boolean;
  reportError: ErrorText | null;
  /** A change of the open report is being saved. */
  changing: boolean;
  /** Who can get the job. Null while loading. */
  janitors: AvailableJanitor[] | null;
  janitorsError: ErrorText | null;
}

export const initialReportsState: ReportsState = {
  view: null,
  list: null,
  listLoading: false,
  listError: null,
  report: null,
  reportLoading: false,
  reportError: null,
  changing: false,
  janitors: null,
  janitorsError: null,
};

export const reportsReducer = createReducer<ReportsState>(
  initialReportsState,
  // The earlier list stays visible until the new one arrives, but only if it is the same view.
  on(ReportsActions.loadList, (state, { query: { view } }) => ({
    ...state,
    view,
    list: state.view === view ? state.list : null,
    listLoading: true,
    listError: null,
  })),
  on(ReportsActions.listLoaded, (state, { list }) => ({ ...state, list, listLoading: false })),
  on(ReportsActions.loadListFailed, (state, { error }) => ({
    ...state,
    list: null,
    listLoading: false,
    listError: error,
  })),

  on(ReportsActions.loadReport, (state, { id }) => ({
    ...state,
    report: state.report?.id === id ? state.report : null,
    reportLoading: true,
    reportError: null,
  })),
  on(ReportsActions.reportLoaded, (state, { report }) => ({
    ...state,
    report,
    reportLoading: false,
  })),
  on(ReportsActions.loadReportFailed, (state, { error }) => ({
    ...state,
    report: null,
    reportLoading: false,
    reportError: error,
  })),
  on(ReportsActions.saved, (state, { report }) => ({ ...state, report })),

  on(
    ReportsActions.cancel,
    ReportsActions.changeSeverity,
    ReportsActions.changeCategory,
    ReportsActions.accept,
    ReportsActions.start,
    ReportsActions.finish,
    ReportsActions.setEstimate,
    ReportsActions.assign,
    (state) => ({ ...state, changing: true }),
  ),
  on(ReportsActions.changed, (state, { report }) => ({
    ...state,
    // Another report may have been opened in the meantime.
    report: state.report?.id === report.id ? report : state.report,
    changing: false,
  })),
  on(ReportsActions.changeFailed, ReportsActions.jobTaken, (state) => ({
    ...state,
    changing: false,
  })),

  // Never an earlier list, because the janitors may have become busy in the meantime.
  on(ReportsActions.loadJanitors, (state) => ({ ...state, janitors: null, janitorsError: null })),
  on(ReportsActions.janitorsLoaded, (state, { janitors }) => ({ ...state, janitors })),
  on(ReportsActions.loadJanitorsFailed, (state, { error }) => ({ ...state, janitorsError: error })),
);
