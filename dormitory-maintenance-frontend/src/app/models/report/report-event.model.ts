import { ReportStatus } from '@models/report/report-status.model';

export interface ReportEvent {
  id: string;
  status: ReportStatus;
  comment?: string;
  createdAt: string;
  authorName: string;
}
