import {
  ACTIVE_STATUSES,
  type ReportAction,
  type ReportDetails,
  type SetEstimate,
} from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import type { Job, MaintenanceReport, Prisma, User } from '../generated/prisma/client.js';
import {
  NotificationsService,
  type NewNotification,
} from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireAction } from './report-actions.js';
import { ReportHistory } from './report-history.js';
import { jobOf, LAST_JOB } from './report-job.js';
import { lockReports } from './report-lock.js';
import { aboutNewStatus } from './report-notices.js';
import { ReportsService } from './reports.service.js';
import { specializationsOf, visibleTo } from './visible-reports.js';

interface Step {
  tx: Prisma.TransactionClient;
  report: MaintenanceReport;
  /** The caller's own job on the report. Null while they are accepting it. */
  job: Job | null;
  /** Another report on which the caller has an active job. */
  active: MaintenanceReport | null;
}

/** The work of a janitor on reports. The caller is always that janitor. */
@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportsService,
    private readonly history: ReportHistory,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  accept(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'accept', async ({ tx, report, active }) => {
      if (active) {
        throw new AppError('ACTIVE_JOB_EXISTS');
      }
      await tx.job.create({
        data: { maintenanceReportId: id, janitorId: caller.id, createdAt: this.clock.now() },
      });
      return this.changeStatus(tx, caller, report, 'accepted', {
        eventType: 'job_accepted',
        janitorId: caller.id,
        comment,
      });
    });
  }

  /** Starts or continues a job. The one that was active until now is paused. */
  start(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'start', async ({ tx, report, job, active }) => {
      // The comment is only about the chosen report, so the other one gets an explanation.
      const paused = active
        ? await this.changeStatus(tx, caller, active, 'paused', {
            eventType: 'job_paused',
            pauseReason: 'other_job',
          })
        : [];
      const first = !job?.startedAt;
      if (first) {
        await changeJob(tx, id, { startedAt: this.clock.now() });
      }
      const started = await this.changeStatus(tx, caller, report, 'in_progress', {
        eventType: first ? 'job_started' : 'job_resumed',
        comment,
      });
      return [...paused, ...started];
    });
  }

  finish(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'finish', async ({ tx, report }) => {
      await changeJob(tx, id, { endedAt: this.clock.now() });
      return this.changeStatus(tx, caller, report, 'finished', {
        eventType: 'job_finished',
        comment,
      });
    });
  }

  /** The same estimate again changes nothing. */
  setEstimate(
    caller: User,
    id: string,
    { value, unit, comment }: SetEstimate,
  ): Promise<ReportDetails> {
    return this.step(caller, id, 'estimate', async ({ tx, job }) => {
      if (job?.estimateValue === value && job.estimateUnit === unit) {
        return [];
      }
      const estimate = { estimateValue: value, estimateUnit: unit };
      await changeJob(tx, id, estimate);
      await this.history.record(tx, {
        reportId: id,
        actorId: caller.id,
        eventType: 'time_estimate_updated',
        ...estimate,
        comment,
      });
      return [];
    });
  }

  /**
   * Locks the janitor and then the reports, checks that the janitor can do the action now, and
   * answers with the result. `work` returns the notifications about the change.
   *
   * Everything that changes the jobs of a janitor locks the janitor first. Their active job
   * therefore stays the same until the end of the transaction.
   */
  private async step(
    caller: User,
    id: string,
    action: ReportAction,
    work: (step: Step) => Promise<NewNotification[]>,
  ): Promise<ReportDetails> {
    const saved = await this.prisma.$transaction(async (tx) => {
      const { deactivatedAt } = await lockUser(tx, caller.id);
      if (deactivatedAt) {
        throw new AppError('NOT_LOGGED_IN');
      }
      const other = await tx.maintenanceReport.findFirst({
        where: {
          id: { not: id },
          status: { in: [...ACTIVE_STATUSES] },
          jobs: { some: { janitorId: caller.id, endedAt: null } },
        },
        select: { id: true },
      });
      await lockReports(tx, other ? [id, other.id] : [id]);

      const report = await this.find(tx, caller, id, action);
      const active = other
        ? await tx.maintenanceReport.findUniqueOrThrow({ where: { id: other.id } })
        : null;
      return this.notifications.save(tx, await work({ tx, report, job: jobOf(report), active }));
    });
    await this.notifications.deliver(saved);
    return this.reports.get(caller, id);
  }

  /** The report in its current state, if the action is possible. */
  private async find(tx: Prisma.TransactionClient, caller: User, id: string, action: ReportAction) {
    const specializations = await specializationsOf(tx, caller);
    const visible = await visibleTo(tx, caller);
    // Whoever accepts too late can no longer open the report, but still gets the exact reason.
    const acceptable = { category: { in: specializations } };
    const report = await tx.maintenanceReport.findFirst({
      where: { AND: [{ id }, action === 'accept' ? { OR: [visible, acceptable] } : visible] },
      include: LAST_JOB,
    });
    if (!report) {
      throw new AppError('NOT_FOUND');
    }
    requireAction({ ...caller, specializations }, report, action);
    return report;
  }

  /** Changes the status, writes it into the history and prepares the notification about it. */
  private async changeStatus(
    tx: Prisma.TransactionClient,
    caller: User,
    report: MaintenanceReport,
    status: MaintenanceReport['status'],
    event: Pick<
      Prisma.MaintenanceReportEventUncheckedCreateInput,
      'eventType' | 'janitorId' | 'pauseReason' | 'comment'
    >,
  ): Promise<NewNotification[]> {
    const after = await tx.maintenanceReport.update({
      where: { id: report.id },
      data: { status },
    });
    await this.history.record(tx, {
      reportId: report.id,
      actorId: caller.id,
      fromStatus: report.status,
      toStatus: status,
      ...event,
    });
    return aboutNewStatus(tx, report, after, caller.id);
  }
}

/** Changes the current job of a report. */
async function changeJob(
  tx: Prisma.TransactionClient,
  reportId: string,
  data: Prisma.JobUncheckedUpdateManyInput,
): Promise<void> {
  await tx.job.updateMany({ where: { maintenanceReportId: reportId, endedAt: null }, data });
}
