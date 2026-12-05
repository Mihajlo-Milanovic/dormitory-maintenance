import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';

export type ReportSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'severity'
  | 'status'
  | 'category';

export type SortDirection = 'asc' | 'desc';

export interface ReportQuery {
  status?: ReportStatus;
  category?: ReportCategory;
  severity?: ReportSeverity;
  assignedToMe?: boolean;
  unassigned?: boolean;
  /** Only the caller's active jobs (Accepted / Repair in progress). */
  activeOnly?: boolean;
  /** Only reports an administrator can reassign. */
  reassignable?: boolean;
  search?: string;
  /** 1-based page number. */
  page?: number;
  pageSize?: number;
  sortBy?: ReportSortField;
  sortDir?: SortDirection;
}

export type ReportFilters = Omit<
  ReportQuery,
  'page' | 'pageSize' | 'sortBy' | 'sortDir'
>;
