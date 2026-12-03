import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';
import { ReportEvent } from '@models/report/report-event.model';

export interface ReportJob {
  id: string;
  janitorId: string;
  janitorName: string;
  estimateMinutes?: number;
  startedAt: string;
  finishedAt?: string;
}

export interface Report {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  location: string;
  severity: ReportSeverity;
  status: ReportStatus;
  studentId: string;
  studentName: string;
  janitorId?: string;
  janitorName?: string;
  activeJobId?: string;
  jobs: ReportJob[];
  timeEstimateMinutes?: number;
  photoUrl?: string;
  attachments: string[];
  events: ReportEvent[];
  createdAt: string;
  updatedAt: string;
}
