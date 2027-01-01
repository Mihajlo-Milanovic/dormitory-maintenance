import { ACTIVE_STATUSES, type Category } from '@dormitory/shared';
import type { Prisma } from '../generated/prisma/client.js';

const WITH_JOBS = {
  jobs: {
    select: { createdAt: true, endedAt: true, maintenanceReport: { select: { status: true } } },
  },
} satisfies Prisma.UserInclude;

type JanitorRow = Prisma.UserGetPayload<{ include: typeof WITH_JOBS }>;

export interface Workload {
  unfinishedJobs: number;
  hasActiveJob: boolean;
  /** When they were last given a job. Null if they never had one. */
  lastGivenAt: Date | null;
}

/** Janitors who can be given a report of a category, with all their jobs. */
export async function availableFor(
  client: Prisma.TransactionClient,
  category: Category,
): Promise<(JanitorRow & Workload)[]> {
  const janitors = await client.user.findMany({
    where: {
      role: 'janitor',
      activatedAt: { not: null },
      deactivatedAt: null,
      specializations: { some: { category } },
    },
    include: WITH_JOBS,
  });
  return janitors.map((janitor) => ({ ...janitor, ...workload(janitor.jobs) }));
}

function workload(jobs: JanitorRow['jobs']): Workload {
  const unfinished = jobs.filter(({ endedAt }) => endedAt === null);
  const given = jobs.map(({ createdAt }) => createdAt.getTime());
  return {
    unfinishedJobs: unfinished.length,
    hasActiveJob: unfinished.some(({ maintenanceReport: { status } }) =>
      ACTIVE_STATUSES.includes(status),
    ),
    lastGivenAt: given.length > 0 ? new Date(Math.max(...given)) : null,
  };
}
