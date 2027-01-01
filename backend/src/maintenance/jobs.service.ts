import type { ReportAction, ReportDetails, RequestSupplies, SetEstimate } from '@dormitory/shared';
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
import { JobChanges } from './job-changes.js';
import { requireAction } from './report-actions.js';
import { ReportHistory } from './report-history.js';
import { jobOf, WORK, type WithRequests } from './report-job.js';
import { aboutNewStatus, aboutRequestedSupplies } from './report-notices.js';
import { ReportsService } from './reports.service.js';
import { specializationsOf, visibleTo } from './visible-reports.js';

interface Step {
  tx: Prisma.TransactionClient;
  report: MaintenanceReport & WithRequests;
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
    private readonly changes: JobChanges,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  accept(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'accept', async ({ tx, report, active }) => {
      if (active) {
        throw new AppError('ACTIVE_JOB_EXISTS');
      }
      const after = await this.changes.give(tx, caller.id, report, caller.id, {
        eventType: 'job_accepted',
        comment,
      });
      return aboutNewStatus(tx, report, after, caller.id);
    });
  }

  /** Starts or continues a job. The one that was active until now is paused. */
  start(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'start', async ({ tx, report, job, active }) => {
      // The comment is only about the chosen report, so the other one gets an explanation.
      const paused = active
        ? await aboutNewStatus(
            tx,
            active,
            await this.changes.changeStatus(tx, caller.id, active, 'paused', {
              eventType: 'job_paused',
              pauseReason: 'other_job',
            }),
            caller.id,
          )
        : [];
      const first = !job?.startedAt;
      if (first) {
        await this.changes.update(tx, id, { startedAt: this.clock.now() });
      }
      const after = await this.changes.changeStatus(tx, caller.id, report, 'in_progress', {
        eventType: first ? 'job_started' : 'job_resumed',
        comment,
      });
      return [...paused, ...(await aboutNewStatus(tx, report, after, caller.id))];
    });
  }

  finish(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.step(caller, id, 'finish', async ({ tx, report }) => {
      await this.changes.end(tx, id);
      const after = await this.changes.changeStatus(tx, caller.id, report, 'finished', {
        eventType: 'job_finished',
        comment,
      });
      return aboutNewStatus(tx, report, after, caller.id);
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
      await this.changes.update(tx, id, estimate);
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

  /** The repair stops until the supplies arrive or are refused. */
  requestSupplies(
    caller: User,
    id: string,
    { items, note }: RequestSupplies,
  ): Promise<ReportDetails> {
    return this.step(caller, id, 'request_supplies', async ({ tx, report }) => {
      await tx.supplyRequest.create({
        data: {
          maintenanceReportId: id,
          janitorId: caller.id,
          note,
          createdAt: this.clock.now(),
          items: { create: items },
        },
      });
      const after = await this.changes.changeStatus(tx, caller.id, report, 'waiting_for_supplies', {
        eventType: 'supply_requested',
        supplyStatus: 'requested',
      });
      return aboutRequestedSupplies(tx, report, after, caller.id);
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
      const active = await this.changes.lockWithActive(tx, id, caller.id);
      const report = await this.find(tx, caller, id, action);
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
      include: WORK,
    });
    if (!report) {
      throw new AppError('NOT_FOUND');
    }
    requireAction({ ...caller, specializations }, report, action);
    return report;
  }
}
