import { Report } from '@models/report/report.model';

export interface AdminReportsState {
  reports: Report[];
  loading: boolean;
  error: string | null;
  savingIds: string[];
  mutationError: string | null;
}

export const initialAdminReportsState: AdminReportsState = {
  reports: [],
  loading: false,
  error: null,
  savingIds: [],
  mutationError: null,
};
