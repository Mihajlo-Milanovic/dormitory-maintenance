import { CATEGORIES, type Category } from './categories.js';
import {
  COMMENT_MAX_LENGTH,
  REPORT_DESCRIPTION_MAX_LENGTH,
  REPORT_LOCATION_MAX_LENGTH,
  REPORT_TITLE_MAX_LENGTH,
} from './limits.js';
import { pagingSchema, type Page } from './paging.js';
import type { SupplyRequest } from './supply-requests.js';
import { requiredText, z } from './validation.js';

/** From the lowest to the highest. The database keeps this order, so it can sort by it. */
export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** The database keeps this order. It puts the active job of a janitor before the paused ones. */
export const REPORT_STATUSES = [
  'waiting',
  'accepted',
  'in_progress',
  'paused',
  'waiting_for_supplies',
  'finished',
  'cancelled',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Nothing on such a report can be changed any more. */
export const CLOSED_STATUSES: readonly ReportStatus[] = ['finished', 'cancelled'];

export const REPORT_EVENT_TYPES = [
  'report_created',
  'report_updated',
  'report_cancelled',
  'status_change',
  'severity_change',
  'category_change',
  'job_accepted',
  'job_assigned',
  'job_started',
  'job_paused',
  'job_resumed',
  'job_finished',
  'job_reassigned',
  'time_estimate_updated',
  'supply_requested',
  'supply_updated',
] as const;
export type ReportEventType = (typeof REPORT_EVENT_TYPES)[number];

export const ESTIMATE_UNITS = ['minutes', 'hours', 'days'] as const;
export type EstimateUnit = (typeof ESTIMATE_UNITS)[number];

/** Why a job was paused automatically. */
export const PAUSE_REASONS = ['urgent_job', 'other_job'] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];

export const SUPPLY_STATUSES = ['requested', 'ordered', 'delivered', 'rejected'] as const;
export type SupplyStatus = (typeof SUPPLY_STATUSES)[number];

/** What a user can do with a report. The server says which of these are allowed now. */
export const REPORT_ACTIONS = [
  'edit',
  'cancel',
  'change_severity',
  'change_category',
  'accept',
  'start',
  'finish',
  'estimate',
  'assign',
  'request_supplies',
] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

/** Names are visible to everyone who can open a report. Emails are not. */
export interface PersonName {
  firstName: string;
  lastName: string;
}

export interface Estimate {
  value: number;
  unit: EstimateUnit;
}

export interface Report {
  id: string;
  title: string;
  category: Category;
  severity: Severity;
  status: ReportStatus;
  location: string;
  createdAt: string;
  reporter: PersonName;
  /** Who has the job, or who finished it. Null while nobody has it. */
  janitor: ({ id: string } & PersonName) | null;
  estimate: Estimate | null;
}

/** One step in the history of a report. Values that a step does not have are null. */
export interface ReportEvent {
  id: string;
  type: ReportEventType;
  at: string;
  comment: string | null;
  actor: PersonName;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus | null;
  fromSeverity: Severity | null;
  toSeverity: Severity | null;
  fromCategory: Category | null;
  toCategory: Category | null;
  /** Who got the job. */
  janitor: PersonName | null;
  estimate: Estimate | null;
  supplyStatus: SupplyStatus | null;
  /** The day when the supplies should arrive, as YYYY-MM-DD. */
  expectedAt: string | null;
  pauseReason: PauseReason | null;
}

export interface ReportDetails extends Report {
  description: string;
  /** The oldest first. */
  events: ReportEvent[];
  /** The newest first. */
  supplyRequests: SupplyRequest[];
  /** What the caller can do now. */
  actions: ReportAction[];
}

export type ReportList = Page<Report>;

export const createReportSchema = z.object({
  category: z.enum(CATEGORIES),
  title: requiredText(REPORT_TITLE_MAX_LENGTH),
  description: requiredText(REPORT_DESCRIPTION_MAX_LENGTH),
  location: requiredText(REPORT_LOCATION_MAX_LENGTH),
  severity: z.enum(SEVERITIES),
});
export type CreateReport = z.infer<typeof createReportSchema>;

/** Only the fields that are sent are changed. */
export const updateReportSchema = createReportSchema.partial();
export type UpdateReport = z.infer<typeof updateReportSchema>;

/** An empty comment is the same as none. */
export const commentSchema = z
  .string()
  .trim()
  .max(COMMENT_MAX_LENGTH, 'TOO_LONG')
  .nullable()
  .default(null)
  .transform((comment) => comment || null);

export const cancelReportSchema = z.object({ comment: commentSchema });
export type CancelReport = z.infer<typeof cancelReportSchema>;

export const changeSeveritySchema = z.object({
  severity: z.enum(SEVERITIES),
  comment: commentSchema,
});
export type ChangeSeverity = z.infer<typeof changeSeveritySchema>;

export const changeCategorySchema = z.object({
  category: z.enum(CATEGORIES),
  comment: commentSchema,
});
export type ChangeCategory = z.infer<typeof changeCategorySchema>;

/** `current` and `earlier` are the jobs of a janitor. */
export const REPORT_VIEWS = ['own', 'waiting', 'current', 'earlier', 'all'] as const;
export type ReportView = (typeof REPORT_VIEWS)[number];

/** The filters are used only by the view `all`. */
export const reportQuerySchema = pagingSchema.extend({
  view: z.enum(REPORT_VIEWS),
  /** One or more, separated by commas. */
  status: z
    .string()
    .transform((value) => value.split(','))
    .pipe(z.array(z.enum(REPORT_STATUSES)))
    .optional(),
  category: z.enum(CATEGORIES).optional(),
  severity: z.enum(SEVERITIES).optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;
