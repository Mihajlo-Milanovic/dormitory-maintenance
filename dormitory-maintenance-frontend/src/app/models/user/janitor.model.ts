import { JanitorSpecialization } from '@models/janitor-specialication.model';
import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';
import { User } from '@models/user/user.model';

export interface JanitorCurrentJob {
  id: string;
  reportId: string;
  startedAt: string;
  estimateMinutes?: number | null;
  report: {
    id: string;
    title: string;
    severity: ReportSeverity;
    status: ReportStatus;
    category: ReportCategory;
    location: string;
  };
}

export interface JanitorListItem extends User {
  isAvailable: boolean;
  currentJob: JanitorCurrentJob | null;
}

export interface JanitorFilters {
  specialization?: JanitorSpecialization;
  available?: boolean;
  currentJobSeverity?: ReportSeverity;
}
