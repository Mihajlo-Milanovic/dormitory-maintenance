import {
  OPEN_SUPPLY_STATUSES,
  type Paging,
  type SupplyRequestInList,
  type SupplyRequestList,
  type SupplyStatus,
} from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import type { User } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReportHistory } from './report-history.js';
import { LAST_JOB } from './report-job.js';
import { lockReports } from './report-lock.js';
import { aboutSupplies } from './report-notices.js';
import { SUPPLY_REQUEST_IN_LIST, toDay, toSupplyRequestInList } from './to-supply-request.js';

interface Change {
  status: SupplyStatus;
  expectedAt?: Date;
  rejectionReason?: string;
}

/** The supervisor orders supplies. The janitor then continues the repair themselves. */
@Injectable()
export class SupplyRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: ReportHistory,
    private readonly notifications: NotificationsService,
  ) {}

  /** Only open requests. Those that are not ordered yet are first, and then the oldest. */
  async list({ page, pageSize }: Paging): Promise<SupplyRequestList> {
    const where = { status: { in: [...OPEN_SUPPLY_STATUSES] } };
    const [requests, total] = await this.prisma.$transaction([
      this.prisma.supplyRequest.findMany({
        where,
        include: SUPPLY_REQUEST_IN_LIST,
        orderBy: [{ status: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.supplyRequest.count({ where }),
    ]);
    return { items: requests.map(toSupplyRequestInList), total };
  }

  order(caller: User, id: string, expectedAt: string): Promise<SupplyRequestInList> {
    return this.change(caller, id, OPEN_SUPPLY_STATUSES, {
      status: 'ordered',
      expectedAt: new Date(expectedAt),
    });
  }

  deliver(caller: User, id: string): Promise<SupplyRequestInList> {
    return this.change(caller, id, ['ordered'], { status: 'delivered' });
  }

  reject(caller: User, id: string, rejectionReason: string): Promise<SupplyRequestInList> {
    return this.change(caller, id, OPEN_SUPPLY_STATUSES, { status: 'rejected', rejectionReason });
  }

  /**
   * Locks the report and only then reads who has the job, so the right janitor is notified even if
   * the job is given to someone else at the same moment.
   */
  private async change(
    caller: User,
    id: string,
    possible: readonly SupplyStatus[],
    change: Change,
  ): Promise<SupplyRequestInList> {
    const saved = await this.prisma.$transaction(async (tx) => {
      const found = await tx.supplyRequest.findUnique({
        where: { id },
        select: { maintenanceReportId: true },
      });
      if (!found) {
        throw new AppError('NOT_FOUND');
      }
      await lockReports(tx, [found.maintenanceReportId]);
      const request = await tx.supplyRequest.findUniqueOrThrow({
        where: { id },
        include: { maintenanceReport: { include: LAST_JOB } },
      });
      if (!possible.includes(request.status)) {
        throw new AppError('REPORT_CHANGED');
      }
      const { status, expectedAt = null } = change;
      if (status === request.status && toDay(expectedAt) === toDay(request.expectedAt)) {
        return []; // the same day again
      }

      await tx.supplyRequest.update({ where: { id }, data: change });
      await this.history.record(tx, {
        reportId: request.maintenanceReportId,
        actorId: caller.id,
        eventType: 'supply_updated',
        supplyStatus: status,
        expectedAt,
      });
      const news = { status, expectedAt: toDay(expectedAt) };
      const notices = await aboutSupplies(tx, request.maintenanceReport, news, caller.id);
      return this.notifications.save(tx, notices);
    });
    await this.notifications.deliver(saved);

    const request = await this.prisma.supplyRequest.findUniqueOrThrow({
      where: { id },
      include: SUPPLY_REQUEST_IN_LIST,
    });
    return toSupplyRequestInList(request);
  }
}
