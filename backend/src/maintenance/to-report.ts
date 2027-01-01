import type { Estimate, Report, ReportDetails, ReportEvent } from '@dormitory/shared';
import type { EstimateUnit, Prisma } from '../generated/prisma/client.js';
import { actionsFor, type ActingUser } from './report-actions.js';
import { jobOf, LAST_JOB } from './report-job.js';
import { SUPPLY_REQUEST, toDay, toSupplyRequest } from './to-supply-request.js';

/** Only names. Everyone who can open a report sees them, so an email must never be added. */
const NAME = { select: { firstName: true, lastName: true } } as const;

/** Everything `toReport` needs. */
export const REPORT = { reporter: NAME, ...LAST_JOB } satisfies Prisma.MaintenanceReportInclude;

/** Everything `toReportDetails` needs. */
export const REPORT_DETAILS = {
  ...REPORT,
  events: {
    include: { actor: NAME, janitor: NAME },
    orderBy: [{ at: 'asc' }, { id: 'asc' }],
  },
  supplyRequests: {
    include: SUPPLY_REQUEST,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  },
} satisfies Prisma.MaintenanceReportInclude;

type ReportRow = Prisma.MaintenanceReportGetPayload<{ include: typeof REPORT }>;
type DetailsRow = Prisma.MaintenanceReportGetPayload<{ include: typeof REPORT_DETAILS }>;
type EventRow = DetailsRow['events'][number];

export function toReport(report: ReportRow): Report {
  const { id, title, category, severity, status, location, createdAt, reporter } = report;
  const job = jobOf(report);
  return {
    id,
    title,
    category,
    severity,
    status,
    location,
    createdAt: createdAt.toISOString(),
    reporter,
    janitor: job && job.janitor,
    estimate: job && toEstimate(job.estimateValue, job.estimateUnit),
  };
}

export function toReportDetails(caller: ActingUser, report: DetailsRow): ReportDetails {
  return {
    ...toReport(report),
    description: report.description,
    events: report.events.map(toEvent),
    supplyRequests: report.supplyRequests.map(toSupplyRequest),
    actions: actionsFor(caller, report),
  };
}

function toEvent(event: EventRow): ReportEvent {
  const { id, comment, actor, fromStatus, toStatus, fromSeverity, toSeverity } = event;
  const { fromCategory, toCategory, janitor, supplyStatus, pauseReason } = event;
  return {
    id,
    type: event.eventType,
    at: event.at.toISOString(),
    comment,
    actor,
    fromStatus,
    toStatus,
    fromSeverity,
    toSeverity,
    fromCategory,
    toCategory,
    janitor,
    estimate: toEstimate(event.estimateValue, event.estimateUnit),
    supplyStatus,
    expectedAt: toDay(event.expectedAt),
    pauseReason,
  };
}

function toEstimate(value: number | null, unit: EstimateUnit | null): Estimate | null {
  return value === null || unit === null ? null : { value, unit };
}
