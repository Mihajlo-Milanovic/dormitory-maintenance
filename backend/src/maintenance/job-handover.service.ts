import { Injectable } from '@nestjs/common';
import type { Category } from '@dormitory/shared';
import type { Prisma, User } from '../generated/prisma/client.js';
import {
  NotificationsService,
  type NewNotification,
} from '../notifications/notifications.service.js';
import { availableFor } from './available-janitors.js';
import { JobChanges } from './job-changes.js';
import { WORK } from './report-job.js';
import { lockReports } from './report-lock.js';
import { aboutGivenJob, aboutReturnedReport } from './report-notices.js';

/** Finds new janitors for the jobs of one who is being deactivated. */
@Injectable()
export class JobHandoverService {
  constructor(
    private readonly changes: JobChanges,
    private readonly notifications: NotificationsService,
  ) {}

  /** Any janitor can be given a job, so the transaction must start with this. */
  async lockJanitors(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE role = 'janitor' ORDER BY id FOR NO KEY UPDATE`;
  }

  /**
   * Each job goes to a free janitor, or the report waits again. The janitor must already be saved
   * as deactivated. Call the result after the transaction, to send the notifications.
   */
  async handOver(
    tx: Prisma.TransactionClient,
    janitorId: string,
    supervisor: Pick<User, 'id'>,
  ): Promise<() => Promise<void>> {
    const own = { jobs: { some: { janitorId, endedAt: null } } };
    const ids = await tx.maintenanceReport.findMany({ where: own, select: { id: true } });
    await lockReports(
      tx,
      ids.map(({ id }) => id),
    );
    const reports = await tx.maintenanceReport.findMany({
      where: own,
      include: WORK,
      orderBy: [{ severity: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });

    const notices: NewNotification[] = [];
    for (const report of reports) {
      // Worked out again for every job, because the previous one has made someone busy.
      const next = await this.choose(tx, report.category);
      if (next) {
        const after = await this.changes.give(tx, supervisor.id, report, next, {
          eventType: 'job_reassigned',
        });
        const given = { janitorId: next, previousId: janitorId };
        notices.push(...(await aboutGivenJob(tx, report, after, given, supervisor.id)));
      } else {
        await this.changes.end(tx, report.id);
        const after = await this.changes.changeStatus(tx, supervisor.id, report, 'waiting', {
          eventType: 'status_change',
        });
        notices.push(...(await aboutReturnedReport(tx, report, after, supervisor.id)));
      }
    }
    const saved = await this.notifications.save(tx, notices);
    return () => this.notifications.deliver(saved);
  }

  /**
   * The free janitor with the fewest unfinished jobs. Among equals, the one who was given a job the
   * longest ago, and then the one with the oldest account.
   */
  private async choose(
    tx: Prisma.TransactionClient,
    category: Category,
  ): Promise<string | undefined> {
    const janitors = await availableFor(tx, category);
    const [first] = janitors
      .filter(({ hasActiveJob }) => !hasActiveJob)
      .sort(
        (a, b) =>
          a.unfinishedJobs - b.unfinishedJobs ||
          // Someone who never had a job comes first.
          (a.lastGivenAt?.getTime() ?? 0) - (b.lastGivenAt?.getTime() ?? 0) ||
          a.createdAt.getTime() - b.createdAt.getTime(),
      );
    return first?.id;
  }
}
