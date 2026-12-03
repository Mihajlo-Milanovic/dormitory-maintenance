import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';

export type ReportEventType = 'status_change' | 'severity_change';

export interface ReportEvent {
  id: string;
  type: ReportEventType;
  status?: ReportStatus;
  previousStatus?: ReportStatus;
  severity?: ReportSeverity;
  previousSeverity?: ReportSeverity;
  comment?: string;
  createdAt: string;
  authorName: string;
}
