import { Report } from '@models/report/report.model';

export type CallStatus = 'idle' | 'loading' | 'loaded' | 'error';

export interface ReportsState {
  entities: Record<string, Report>;
  ids: string[];
  selectedReportId: string | null;

  listStatus: CallStatus;
  detailStatus: CallStatus;
  listError: string | null;
  detailError: string | null;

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

  listStatus: 'idle',
  detailStatus: 'idle',
  listError: null,
  detailError: null,

  creating: false,
  savingIds: [],
  mutationError: null,

  ownerUserId: null,
};
