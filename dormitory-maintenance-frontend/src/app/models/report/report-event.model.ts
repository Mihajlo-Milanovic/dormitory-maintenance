import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';

export const reportEventTypes = [
  'report_created',
  'report_updated',
  'report_cancelled',
  'status_change',
  'severity_change',
  'job_accepted',
  'job_started',
  'job_finished',
  'job_reassigned',
  'time_estimate_updated',
  'supply_requested',
  'supply_updated',
] as const;

export type ReportEventType = (typeof reportEventTypes)[number];

export const reportEventTitles: Record<ReportEventType, string> = {
  report_created: 'Request created',
  report_updated: 'Request updated',
  report_cancelled: 'Request cancelled',
  status_change: 'Status changed',
  severity_change: 'Severity changed',
  job_accepted: 'Job accepted',
  job_started: 'Repair started',
  job_finished: 'Repair finished',
  job_reassigned: 'Job reassigned',
  time_estimate_updated: 'Time estimate updated',
  supply_requested: 'Supplies requested',
  supply_updated: 'Supply status updated',
};

export interface ReportEvent {
  id: string;
  type: ReportEventType;
  title: string;
  status?: ReportStatus;
  previousStatus?: ReportStatus;
  severity?: ReportSeverity;
  previousSeverity?: ReportSeverity;
  comment?: string;
  createdAt: string;
  authorName: string;
}
