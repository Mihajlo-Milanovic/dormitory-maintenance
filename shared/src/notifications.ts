import type { Category } from './categories.js';
import type { Page } from './paging.js';
import type { ReportStatus, Severity, SupplyStatus } from './reports.js';
import { z } from './validation.js';

export const NOTIFICATION_TYPES = [
  'report_created',
  'report_status_changed',
  'report_severity_changed',
  'report_category_changed',
  'job_assigned',
  'job_taken_away',
  'report_returned',
  'supplies_requested',
  'supplies_updated',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** The report as it was when the notification was sent. */
interface AboutReport {
  reportId: string;
  title: string;
}

/** Only what the text needs. The page writes it in the language of the reader. */
export interface NotificationPayloads {
  report_created: AboutReport & { category: Category; severity: Severity };
  report_status_changed: AboutReport & { status: ReportStatus };
  report_severity_changed: AboutReport & { from: Severity; to: Severity };
  report_category_changed: AboutReport & { from: Category; to: Category };
  job_assigned: AboutReport;
  job_taken_away: AboutReport;
  report_returned: AboutReport;
  supplies_requested: AboutReport;
  /** The day when the supplies should arrive, as YYYY-MM-DD. */
  supplies_updated: AboutReport & { status: SupplyStatus; expectedAt: string | null };
}

/** A type together with its own payload. */
export type NotificationContent = {
  [Type in NotificationType]: { type: Type; payload: NotificationPayloads[Type] };
}[NotificationType];

export type Notification = NotificationContent & {
  id: string;
  createdAt: string;
  readAt: string | null;
};

export interface NotificationList extends Page<Notification> {
  /** The number of unread ones on all pages. */
  unread: number;
}

/** `until` is the time of the newest notification that the user has seen. */
export const readAllSchema = z.object({ until: z.iso.datetime() });
export type ReadAll = z.infer<typeof readAllSchema>;
