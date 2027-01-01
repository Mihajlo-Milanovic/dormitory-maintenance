import type {
  Category,
  CreateReport,
  ReportAction,
  ReportDetails,
  ReportList,
  ReportQuery,
  Severity,
  UpdateReport,
} from '@dormitory/shared';
import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import { CONFIG, type ServerConfig } from '../config/config.js';
import type { MaintenanceReport, Prisma, User } from '../generated/prisma/client.js';
import {
  NotificationsService,
  type NewNotification,
} from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { requireAction } from './report-actions.js';
import { ReportHistory } from './report-history.js';
import { lockReports } from './report-lock.js';
import { aboutNewCategory, aboutNewReport, aboutNewSeverity } from './report-notices.js';
import { REPORT, REPORT_DETAILS, toReport, toReportDetails } from './to-report.js';
import { visibleTo, waitingFor } from './visible-reports.js';

const DAY = 24 * 60 * 60_000;
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

/** Reports without the work on them. The caller is whoever sent the request. */
@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: ReportHistory,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<ServerConfig, 'REPORT_LIMIT_DAY'>,
  ) {}

  async list(caller: User, query: ReportQuery): Promise<ReportList> {
    const { where, orderBy } = await this.view(caller, query);
    const [reports, total] = await this.prisma.$transaction([
      this.prisma.maintenanceReport.findMany({
        where,
        include: REPORT,
        orderBy: [...orderBy],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.maintenanceReport.count({ where }),
    ]);
    return { items: reports.map(toReport), total };
  }

  async get(caller: User, id: string): Promise<ReportDetails> {
    const report = await this.prisma.maintenanceReport.findFirst({
      where: { AND: [{ id }, await visibleTo(this.prisma, caller)] },
      include: REPORT_DETAILS,
    });
    if (!report) {
      throw new AppError('NOT_FOUND');
    }
    return toReportDetails(caller, report);
  }

  async create(caller: User, data: CreateReport): Promise<ReportDetails> {
    const { id, saved } = await this.prisma.$transaction(async (tx) => {
      // The lock makes the count reliable when several requests arrive at once.
      const reporter = await lockUser(tx, caller.id);
      if (reporter.deactivatedAt) {
        throw new AppError('NOT_LOGGED_IN');
      }
      const now = this.clock.now();
      const recent = await tx.maintenanceReport.count({
        where: { reporterId: caller.id, createdAt: { gt: new Date(now.getTime() - DAY) } },
      });
      if (recent >= this.config.REPORT_LIMIT_DAY) {
        throw new AppError('TOO_MANY_REPORTS');
      }

      const report = await tx.maintenanceReport.create({
        data: { ...data, reporterId: caller.id, createdAt: now },
      });
      await this.history.record(tx, {
        reportId: report.id,
        actorId: caller.id,
        eventType: 'report_created',
      });
      const notices = await aboutNewReport(tx, report, caller.id);
      return { id: report.id, saved: await this.notifications.save(tx, notices) };
    });
    await this.notifications.deliver(saved);
    return this.get(caller, id);
  }

  /** Changes only the fields that are sent, so an old form does not undo a newer change. */
  async update(caller: User, id: string, data: UpdateReport): Promise<ReportDetails> {
    return this.change(caller, id, 'edit', async (tx, report) => {
      const fields = Object.keys(data) as (keyof UpdateReport)[];
      if (fields.every((field) => data[field] === report[field])) {
        return [];
      }
      const changed = await tx.maintenanceReport.update({ where: { id }, data });
      await this.history.record(tx, {
        reportId: id,
        actorId: caller.id,
        eventType: 'report_updated',
        ...(data.severity && changedSeverity(report, data.severity)),
        ...(data.category && changedCategory(report, data.category)),
      });
      return aboutNewCategory(tx, report, changed, caller.id);
    });
  }

  async cancel(caller: User, id: string, comment: string | null): Promise<ReportDetails> {
    return this.change(caller, id, 'cancel', async (tx, report) => {
      await tx.maintenanceReport.update({ where: { id }, data: { status: 'cancelled' } });
      await this.history.record(tx, {
        reportId: id,
        actorId: caller.id,
        eventType: 'report_cancelled',
        fromStatus: report.status,
        toStatus: 'cancelled',
        comment,
      });
      return [];
    });
  }

  async changeSeverity(
    caller: User,
    id: string,
    severity: Severity,
    comment: string | null,
  ): Promise<ReportDetails> {
    return this.change(caller, id, 'change_severity', async (tx, report) => {
      if (severity === report.severity) {
        return [];
      }
      const changed = await tx.maintenanceReport.update({ where: { id }, data: { severity } });
      await this.history.record(tx, {
        reportId: id,
        actorId: caller.id,
        eventType: 'severity_change',
        ...changedSeverity(report, severity),
        comment,
      });
      return aboutNewSeverity(tx, report, changed, caller.id);
    });
  }

  async changeCategory(
    caller: User,
    id: string,
    category: Category,
    comment: string | null,
  ): Promise<ReportDetails> {
    return this.change(caller, id, 'change_category', async (tx, report) => {
      if (category === report.category) {
        return [];
      }
      const changed = await tx.maintenanceReport.update({ where: { id }, data: { category } });
      await this.history.record(tx, {
        reportId: id,
        actorId: caller.id,
        eventType: 'category_change',
        ...changedCategory(report, category),
        comment,
      });
      return aboutNewCategory(tx, report, changed, caller.id);
    });
  }

  /**
   * Locks a report, checks that the caller can do the action now, and answers with the result.
   * `work` returns the notifications about the change.
   */
  private async change(
    caller: User,
    id: string,
    action: ReportAction,
    work: (tx: Prisma.TransactionClient, report: MaintenanceReport) => Promise<NewNotification[]>,
  ): Promise<ReportDetails> {
    const saved = await this.prisma.$transaction(async (tx) => {
      await lockReports(tx, [id]);
      const report = await tx.maintenanceReport.findFirst({
        where: { AND: [{ id }, await visibleTo(tx, caller)] },
      });
      if (!report) {
        throw new AppError('NOT_FOUND');
      }
      requireAction(caller, report, action);
      return this.notifications.save(tx, await work(tx, report));
    });
    await this.notifications.deliver(saved);
    return this.get(caller, id);
  }

  private async view(caller: User, { view, status, category, severity }: ReportQuery) {
    switch (view) {
      case 'own':
        return { where: { reporterId: caller.id }, orderBy: NEWEST_FIRST };
      case 'waiting':
        requireRole(caller, 'janitor');
        return {
          where: await waitingFor(this.prisma, caller),
          orderBy: [{ severity: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }] as const,
        };
      case 'all':
        requireRole(caller, 'janitor_supervisor');
        return {
          where: {
            ...(status && { status: { in: status } }),
            ...(category && { category }),
            ...(severity && { severity }),
          },
          orderBy: NEWEST_FIRST,
        };
    }
  }
}

function requireRole(caller: User, role: User['role']): void {
  if (caller.role !== role) {
    throw new AppError('FORBIDDEN');
  }
}

/** The values for an event, or nothing if the value stays the same. */
function changedSeverity(report: MaintenanceReport, severity: Severity) {
  return severity === report.severity
    ? {}
    : { fromSeverity: report.severity, toSeverity: severity };
}

function changedCategory(report: MaintenanceReport, category: Category) {
  return category === report.category
    ? {}
    : { fromCategory: report.category, toCategory: category };
}
