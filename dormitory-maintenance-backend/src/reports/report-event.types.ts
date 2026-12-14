import { Prisma, ReportStatus, Severity } from '@prisma/client';

export const ReportEventType = {
  report_created: 'report_created',
  report_updated: 'report_updated',
  report_cancelled: 'report_cancelled',
  status_change: 'status_change',
  severity_change: 'severity_change',
  job_accepted: 'job_accepted',
  job_started: 'job_started',
  job_finished: 'job_finished',
  job_reassigned: 'job_reassigned',
  time_estimate_updated: 'time_estimate_updated',
  supply_requested: 'supply_requested',
  supply_updated: 'supply_updated',
} as const;

export type ReportEventTypeValue = (typeof ReportEventType)[keyof typeof ReportEventType];

export const REPORT_EVENT_TITLES: Record<ReportEventTypeValue, string> = {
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

export interface ReportEventInput {
  reportId: string;
  actorId: string;
  type: ReportEventTypeValue;
  fromStatus?: ReportStatus | null;
  toStatus?: ReportStatus | null;
  fromSeverity?: Severity | null;
  toSeverity?: Severity | null;
  comment?: string | null;
}

export function reportEventData(
  input: ReportEventInput,
): Prisma.ReportEventUncheckedCreateInput {
  return {
    reportId: input.reportId,
    actorId: input.actorId,
    eventType: input.type,
    title: REPORT_EVENT_TITLES[input.type],
    fromStatus: input.fromStatus ?? undefined,
    toStatus: input.toStatus ?? undefined,
    fromSeverity: input.fromSeverity ?? undefined,
    toSeverity: input.toSeverity ?? undefined,
    comment: input.comment?.trim() || null,
  };
}
