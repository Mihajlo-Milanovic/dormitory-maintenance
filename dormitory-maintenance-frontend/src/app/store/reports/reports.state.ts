import { Report } from '@models/report/report.model';
import { ReportFilters, ReportSortField, SortDirection } from '@models/report/report-query.model';
import { CallStatus } from '@models/call-status.model';

export const DEFAULT_REPORT_PAGE_SIZE = 20;
export const DEFAULT_REPORT_SORT: { by: ReportSortField; dir: SortDirection } = {
  by: 'createdAt',
  dir: 'desc',
};

export interface ReportsState {
  entities: Record<string, Report>;
  ids: string[];
  selectedReportId: string | null;
  /** The janitor's current active job, tracked independently of the page. */
  activeJobId: string | null;

  listStatus: CallStatus;
  detailStatus: CallStatus;
  listError: string | null;
  detailError: string | null;

  /** Current server page metadata. `ids` holds only this page. */
  listTotal: number;
  listPage: number; // 1-based, matches the API
  listPageSize: number;
  listSort: { by: ReportSortField; dir: SortDirection };
  listFilters: ReportFilters;

  creating: boolean;
  savingIds: string[];
  mutationError: string | null;

  /** Guards against stale responses after a user switch or logout. */
  ownerUserId: string | null;
}

export const initialReportsState: ReportsState = {
  entities: {},
  ids: [],
  selectedReportId: null,
  activeJobId: null,

  listStatus: 'init',
  detailStatus: 'init',
  listError: null,
  detailError: null,

  listTotal: 0,
  listPage: 1,
  listPageSize: DEFAULT_REPORT_PAGE_SIZE,
  listSort: { ...DEFAULT_REPORT_SORT },
  listFilters: {},

  creating: false,
  savingIds: [],
  mutationError: null,

  ownerUserId: null,
};
