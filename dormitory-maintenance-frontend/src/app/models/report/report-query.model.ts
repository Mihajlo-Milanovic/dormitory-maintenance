import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';

export interface ReportQuery {
  status?: ReportStatus;
  category?: ReportCategory;
  severity?: ReportSeverity;
  assignedToMe?: boolean;
  unassigned?: boolean;
  page?: number;
  pageSize?: number;
}
