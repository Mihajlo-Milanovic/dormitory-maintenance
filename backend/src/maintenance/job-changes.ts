import { ACTIVE_STATUSES } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import type { MaintenanceReport, Prisma } from '../generated/prisma/client.js';
import { ReportHistory, type NewReportEvent } from './report-history.js';
import { hasOpenRequest, type WithRequests } from './report-job.js';
import { lockReports } from './report-lock.js';

/** What the history says about a step, apart from the report, the person and the statuses. */
type Step = Pick<
  NewReportEvent,
  'eventType' | 'janitorId' | 'pauseReason' | 'supplyStatus' | 'comment'
>;

/**
 * The changes that a janitor, the supervisor and a deactivation have in common. All of them need
 * the locks on the janitors first, and then on the reports.
 */
@Injectable()
export class JobChanges {
  constructor(
    private readonly history: ReportHistory,
    private readonly clock: Clock,
  ) {}

  /**
   * Locks a report, together with another one on which the janitor has an active job, and returns
   * the other one. The janitor must already be locked, so their active job cannot change any more.
   */
  async lockWithActive(
    tx: Prisma.TransactionClient,
    reportId: string,
    janitorId: string,
  ): Promise<MaintenanceReport | null> {
    const other = await tx.maintenanceReport.findFirst({
      where: {
        id: { not: reportId },
        status: { in: [...ACTIVE_STATUSES] },
        jobs: { some: { janitorId, endedAt: null } },
      },
      select: { id: true },
    });
    await lockReports(tx, other ? [reportId, other.id] : [reportId]);
    // Read again after the lock, because someone may have changed its title or severity.
    return other && tx.maintenanceReport.findUniqueOrThrow({ where: { id: other.id } });
  }

  /** Changes the status and writes the step into the history. Returns the report after it. */
  async changeStatus(
    tx: Prisma.TransactionClient,
    actorId: string,
    report: MaintenanceReport,
    status: MaintenanceReport['status'],
    step: Step,
  ): Promise<MaintenanceReport> {
    const after = await tx.maintenanceReport.update({
      where: { id: report.id },
      data: { status },
    });
    await this.history.record(tx, {
      reportId: report.id,
      actorId,
      fromStatus: report.status,
      toStatus: status,
      ...step,
    });
    return after;
  }

  /**
   * Gives a report to a janitor. Whoever had it until now loses it. If it still waits for supplies,
   * the job is not active yet.
   */
  async give(
    tx: Prisma.TransactionClient,
    actorId: string,
    report: MaintenanceReport & WithRequests,
    janitorId: string,
    step: Omit<Step, 'janitorId'>,
  ): Promise<MaintenanceReport> {
    await this.end(tx, report.id);
    await tx.job.create({
      data: { maintenanceReportId: report.id, janitorId, createdAt: this.clock.now() },
    });
    const status = hasOpenRequest(report) ? 'waiting_for_supplies' : 'accepted';
    return this.changeStatus(tx, actorId, report, status, { ...step, janitorId });
  }

  /** Changes the current job of a report, if it has one. */
  async update(
    tx: Prisma.TransactionClient,
    reportId: string,
    data: Prisma.JobUncheckedUpdateManyInput,
  ): Promise<void> {
    await tx.job.updateMany({ where: { maintenanceReportId: reportId, endedAt: null }, data });
  }

  async end(tx: Prisma.TransactionClient, reportId: string): Promise<void> {
    await this.update(tx, reportId, { endedAt: this.clock.now() });
  }
}
