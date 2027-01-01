import { OPEN_SUPPLY_STATUSES, type SupplyStatus } from '@dormitory/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** The job that has not ended, or otherwise the one that ended last. */
export const LAST_JOB = {
  jobs: {
    include: { janitor: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: [{ endedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    take: 1,
  },
} satisfies Prisma.MaintenanceReportInclude;

/**
 * The job of whoever has the report now, or of whoever finished it. A report that is waiting or
 * cancelled belongs to nobody, even if a janitor had it before. Needs `LAST_JOB`.
 */
export function jobOf<Job>(report: { status: string; jobs: readonly Job[] }): Job | null {
  const nobody = report.status === 'waiting' || report.status === 'cancelled';
  return nobody ? null : (report.jobs[0] ?? null);
}

/** Everything that decides what can be done with a report. */
export const WORK = {
  ...LAST_JOB,
  supplyRequests: {
    where: { status: { in: [...OPEN_SUPPLY_STATUSES] } },
    select: { status: true },
  },
} satisfies Prisma.MaintenanceReportInclude;

export interface WithRequests {
  supplyRequests: readonly { status: SupplyStatus }[];
}

/** The report waits for supplies. Needs `WORK` or all supply requests. */
export function hasOpenRequest(report: WithRequests): boolean {
  return report.supplyRequests.some(({ status }) => OPEN_SUPPLY_STATUSES.includes(status));
}
