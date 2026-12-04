import { Type } from 'class-transformer';
import {
  IsBooleanString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Category, ReportStatus, Severity } from '@prisma/client';

export const REPORT_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'severity',
  'status',
  'category',
] as const;

export type ReportSortField = (typeof REPORT_SORT_FIELDS)[number];

export type ReportSortDirection = 'asc' | 'desc';

export class ListReportsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  @IsOptional()
  @IsIn(REPORT_SORT_FIELDS)
  sortBy: ReportSortField = 'createdAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortDir: ReportSortDirection = 'desc';

  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @IsOptional()
  @IsEnum(Category)
  category?: Category;

  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @IsOptional()
  @IsBooleanString()
  assignedToMe?: string;

  @IsOptional()
  @IsBooleanString()
  unassigned?: string;

  /** Only the caller's currently active jobs (Accepted / Repair in progress). */
  @IsOptional()
  @IsBooleanString()
  activeOnly?: string;

  /** Narrow to reports an administrator can reassign (open / assigned statuses). */
  @IsOptional()
  @IsBooleanString()
  reassignable?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
