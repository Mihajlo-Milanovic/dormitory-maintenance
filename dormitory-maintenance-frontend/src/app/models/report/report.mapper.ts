import { CreateReportRequest } from '@models/report/create-report-request.model';
import { Paginated } from '@models/common/paginated.model';
import { ReportQuery } from '@models/report/report-query.model';
import { reportCategories, ReportCategory } from '@models/report/report-category.model';
import {
  ReportEvent,
  ReportEventType,
  reportEventTitles,
  reportEventTypes,
} from '@models/report/report-event.model';
import { reportSeverities, ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';
import { Report, ReportJob } from '@models/report/report.model';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function number(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function timestamp(value: unknown): string | undefined {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : undefined;
}

function oneOf<T extends readonly string[]>(values: T, value: unknown): T[number] | undefined {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
    ? (value as T[number])
    : undefined;
}

const REPORT_STATUSES: readonly ReportStatus[] = [
  'Waiting',
  'Accepted',
  'Repair in progress',
  'Waiting for supplies',
  'Finished',
  'Cancelled',
];

export function mapReportStatus(value: unknown): ReportStatus | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim();
  if (normalized === 'Repair_in_progress') return 'Repair in progress';
  if (normalized === 'Waiting_for_supplies') return 'Waiting for supplies';
  return oneOf(REPORT_STATUSES, normalized);
}

export function toApiReportStatus(status: ReportStatus): string {
  if (status === 'Repair in progress') return 'Repair_in_progress';
  if (status === 'Waiting for supplies') return 'Waiting_for_supplies';
  return status;
}

function mapCategory(value: unknown): ReportCategory | undefined {
  return oneOf(reportCategories, value);
}

function mapSeverity(value: unknown): ReportSeverity | undefined {
  return oneOf(reportSeverities, value);
}

function mapEventType(value: unknown): ReportEventType {
  if (typeof value !== 'string') return 'status_change';
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if ((reportEventTypes as readonly string[]).includes(normalized)) {
    return normalized as ReportEventType;
  }
  if (normalized === 'statuschange') return 'status_change';
  if (normalized === 'severitychange') return 'severity_change';
  return 'status_change';
}

export function mapReportEvent(raw: unknown, fallbackId = 'event'): ReportEvent | null {
  if (!record(raw)) return null;

  const createdAt = timestamp(raw['at']) ?? timestamp(raw['createdAt']);
  if (!createdAt) return null;

  const actor = record(raw['actor']) ? raw['actor'] : undefined;
  const type = mapEventType(raw['eventType'] ?? raw['type']);
  return {
    id: text(raw['id']) ?? fallbackId,
    type,
    title: text(raw['title']) ?? reportEventTitles[type],
    status: mapReportStatus(raw['toStatus']) ?? mapReportStatus(raw['status']),
    previousStatus: mapReportStatus(raw['fromStatus']),
    severity: mapSeverity(raw['toSeverity']) ?? mapSeverity(raw['severity']),
    previousSeverity: mapSeverity(raw['fromSeverity']),
    comment: text(raw['comment']),
    createdAt,
    authorName: text(actor?.['name']) ?? text(raw['authorName']) ?? 'System',
  };
}

function mapJob(raw: unknown): ReportJob | null {
  if (!record(raw)) return null;

  const janitor = record(raw['janitor']) ? raw['janitor'] : undefined;
  const id = text(raw['id']);
  const janitorId = text(raw['janitorId']) ?? text(janitor?.['id']);
  const startedAt = timestamp(raw['startedAt']);
  if (!id || !janitorId || !startedAt) return null;

  return {
    id,
    janitorId,
    janitorName: text(janitor?.['name']) ?? text(raw['janitorName']) ?? '',
    estimateMinutes: number(raw['estimateMinutes']),
    startedAt,
    finishedAt: timestamp(raw['finishedAt']),
  };
}

function latest(jobs: ReportJob[], unfinishedOnly: boolean): ReportJob | undefined {
  return jobs
    .filter((job) => (unfinishedOnly ? !job.finishedAt : true))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0];
}

function mapAttachments(raw: unknown): string[] {
  return array(raw)
    .map((attachment) =>
      typeof attachment === 'string'
        ? attachment
        : record(attachment)
          ? text(attachment['url'])
          : undefined,
    )
    .filter((url): url is string => !!url);
}

/** Maps any report response (list item, detail, or refreshed mutation result). */
export function mapApiReport(raw: unknown): Report {
  if (!record(raw)) {
    throw new Error('Invalid report payload');
  }

  const id = text(raw['id']);
  if (!id) {
    throw new Error('Report payload is missing an id');
  }

  const student = record(raw['student']) ? raw['student'] : undefined;
  const jobs = array(raw['jobs'])
    .map(mapJob)
    .filter((job): job is ReportJob => job !== null);
  const activeJob = latest(jobs, true) ?? latest(jobs, false);
  const attachments = mapAttachments(raw['attachments']);
  const photoUrl = text(raw['photoUrl']) ?? attachments[0];

  return {
    id,
    title: text(raw['title']) ?? 'Untitled report',
    description: text(raw['description']) ?? '',
    category: mapCategory(raw['category']) ?? 'other',
    location: text(raw['location']) ?? '',
    severity: mapSeverity(raw['severity']) ?? 'Low',
    status: mapReportStatus(raw['status']) ?? 'Waiting',
    studentId: text(raw['studentId']) ?? text(student?.['id']) ?? '',
    studentName: text(raw['studentName']) ?? text(student?.['name']) ?? '',
    janitorId: activeJob?.janitorId,
    janitorName: activeJob?.janitorName,
    activeJobId: activeJob?.id,
    jobs,
    timeEstimateMinutes: activeJob?.estimateMinutes,
    photoUrl,
    attachments,
    events: array(raw['events'])
      .map((event, index) => mapReportEvent(event, `${id}-event-${index}`))
      .filter((event): event is ReportEvent => event !== null),
    createdAt: timestamp(raw['createdAt']) ?? new Date(0).toISOString(),
    updatedAt:
      timestamp(raw['updatedAt']) ?? timestamp(raw['createdAt']) ?? new Date(0).toISOString(),
  };
}

export function mapApiReportList(value: unknown): Report[] {
  return array(value).map(mapApiReport);
}

/** Maps the paginated list envelope: `{ items, total, page, pageSize }`. */
export function mapApiReportPage(value: unknown): Paginated<Report> {
  if (!record(value) || !Array.isArray(value['items'])) {
    throw new Error('Invalid report page payload');
  }

  const items = value['items'];
  return {
    items: items.map(mapApiReport),
    total: number(value['total']) ?? 0,
    page: number(value['page']) ?? 1,
    pageSize: number(value['pageSize']) ?? items.length,
  };
}

/** Converts UI query values to the backend query-string contract. */
export function toApiReportQuery(query: ReportQuery): Record<string, unknown> {
  const search = query.search?.trim();
  return {
    status: query.status ? toApiReportStatus(query.status) : undefined,
    category: query.category,
    severity: query.severity,
    assignedToMe: query.assignedToMe,
    unassigned: query.unassigned,
    activeOnly: query.activeOnly,
    reassignable: query.reassignable,
    search: search || undefined,
    page: query.page,
    pageSize: query.pageSize,
    sortBy: query.sortBy,
    sortDir: query.sortDir,
  };
}

/** Converts the UI create form model to the backend DTO. */
export function toApiCreateReportPayload(request: CreateReportRequest): Record<string, unknown> {
  return {
    title: request.title,
    description: request.description,
    category: request.category,
    location: request.location,
    severity: request.severity,
    attachments: request.photoUrl ? [request.photoUrl] : undefined,
  };
}
