import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';

export interface CreateReportRequest {
  title: string;
  description: string;
  category: ReportCategory;
  location: string;
  severity: ReportSeverity;
  photoUrl?: string;
}
