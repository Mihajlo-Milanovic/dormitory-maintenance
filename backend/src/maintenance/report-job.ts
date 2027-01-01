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
