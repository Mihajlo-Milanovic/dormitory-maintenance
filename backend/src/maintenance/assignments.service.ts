import type { AssignJob, AvailableJanitor, ReportDetails } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { lockUsers } from '../common/user-lock.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { availableFor } from './available-janitors.js';
import { JobChanges } from './job-changes.js';
import { requireAction } from './report-actions.js';
import { hasOpenRequest, jobOf, WORK } from './report-job.js';
import { aboutGivenJob, aboutNewStatus } from './report-notices.js';
import { ReportsService } from './reports.service.js';
import { visibleTo } from './visible-reports.js';

/** The supervisor gives jobs to janitors. */
@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportsService,
    private readonly changes: JobChanges,
    private readonly notifications: NotificationsService,
  ) {}

  /** Who can get the job, without the one who has it. Those who can start first are first. */
  async janitors(caller: User, id: string): Promise<AvailableJanitor[]> {
    const report = await this.find(this.prisma, caller, id);
    const current = jobOf(report)?.janitorId;
    const janitors = await availableFor(this.prisma, report.category);
    return janitors
      .filter((janitor) => janitor.id !== current)
      .sort(
        (a, b) =>
          Number(a.hasActiveJob) - Number(b.hasActiveJob) ||
          a.unfinishedJobs - b.unfinishedJobs ||
          a.lastName.localeCompare(b.lastName, 'sr-Latn') ||
          a.firstName.localeCompare(b.firstName, 'sr-Latn'),
      )
      .map(({ id, firstName, lastName, unfinishedJobs, hasActiveJob }) => ({
        id,
        firstName,
        lastName,
        unfinishedJobs,
        hasActiveJob,
      }));
  }

  /** `currentJanitorId` is who had the job when the supervisor made the decision. */
  async assign(
    caller: User,
    id: string,
    { janitorId, currentJanitorId, comment }: AssignJob,
  ): Promise<ReportDetails> {
    const saved = await this.prisma.$transaction(async (tx) => {
      // Both together and in one order, so two opposite reassignments cannot block each other.
      await lockUsers(tx, currentJanitorId ? [janitorId, currentJanitorId] : [janitorId]);
      const active = await this.changes.lockWithActive(tx, id, janitorId);

      const report = await this.find(tx, caller, id);
      const previousId = jobOf(report)?.janitorId ?? null;
      if (previousId !== currentJanitorId) {
        throw new AppError('REPORT_CHANGED');
      }
      const available = await availableFor(tx, report.category);
      if (janitorId === previousId || !available.some((janitor) => janitor.id === janitorId)) {
        throw new AppError('JANITOR_NOT_AVAILABLE');
      }

      // A job that waits for supplies is not active, so the janitor continues the other one.
      // The comment is only about the chosen report, so the other one gets an explanation.
      const paused =
        active && !hasOpenRequest(report)
          ? await aboutNewStatus(
              tx,
              active,
              await this.changes.changeStatus(tx, caller.id, active, 'paused', {
                eventType: 'job_paused',
                pauseReason: 'urgent_job',
              }),
              caller.id,
            )
          : [];
      const after = await this.changes.give(tx, caller.id, report, janitorId, {
        eventType: previousId ? 'job_reassigned' : 'job_assigned',
        comment,
      });
      const given = await aboutGivenJob(tx, report, after, { janitorId, previousId }, caller.id);
      return this.notifications.save(tx, [...paused, ...given]);
    });
    await this.notifications.deliver(saved);
    return this.reports.get(caller, id);
  }

  /** The report, if its job can be given to someone now. */
  private async find(client: Prisma.TransactionClient, caller: User, id: string) {
    const report = await client.maintenanceReport.findFirst({
      where: { AND: [{ id }, await visibleTo(client, caller)] },
      include: WORK,
    });
    if (!report) {
      throw new AppError('NOT_FOUND');
    }
    requireAction({ ...caller, specializations: [] }, report, 'assign');
    return report;
  }
}
