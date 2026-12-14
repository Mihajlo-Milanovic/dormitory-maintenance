import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { CreateReportDto } from './dto/create-report.dto.js';
import { UpdateReportDto } from './dto/update-report.dto.js';
import { ReassignReportDto } from './dto/reassign-report.dto.js';
import {
  ListReportsQueryDto,
  ReportSortField,
  ReportSortDirection,
} from './dto/list-reports-query.dto.js';
import { Role, ReportStatus, Prisma } from '@prisma/client';
import { ReportEventType, reportEventData } from './report-event.types.js';

const REPORT_SORT_ORDER: Record<
  ReportSortField,
  (direction: ReportSortDirection) => Prisma.ReportOrderByWithRelationInput
> = {
  createdAt: (direction) => ({ createdAt: direction }),
  updatedAt: (direction) => ({ updatedAt: direction }),
  severity: (direction) => ({ severity: direction }),
  status: (direction) => ({ status: direction }),
  category: (direction) => ({ category: direction }),
};

const REASSIGNABLE_STATUSES: ReportStatus[] = [
  ReportStatus.Waiting,
  ReportStatus.Accepted,
  ReportStatus.Repair_in_progress,
  ReportStatus.Waiting_for_supplies,
];


@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async create(studentId: string, dto: CreateReportDto) {
    const report = await this.prisma.$transaction(async (tx) => {
      const newReport = await tx.report.create({
        data: {
          studentId,
          category: dto.category,
          title: dto.title,
          description: dto.description,
          location: dto.location,
          severity: dto.severity,
          status: ReportStatus.Waiting,
          attachments: dto.attachments?.length
            ? {
                create: dto.attachments.map((url) => ({ url })),
              }
            : undefined,
        },
        include: { attachments: true },
      });

      await tx.reportEvent.create({
        data: reportEventData({
          reportId: newReport.id,
          actorId: studentId,
          type: ReportEventType.report_created,
          toStatus: ReportStatus.Waiting,
        }),
      });

      return newReport;
    });

    const fullReport = await this.findOne(
      { id: studentId, role: Role.student },
      report.id,
    );
    void this.notifications.broadcastToCategory(
      dto.category,
      'report.created',
      fullReport,
    );
    void this.notifications.broadcastToRole(
      'admin',
      'report.created',
      fullReport,
    );

    return fullReport;
  }

  async findAll(
    user: { id: string; role: Role },
    query: ListReportsQueryDto,
  ) {
    const {
      page = 1,
      pageSize = 20,
      sortBy = 'createdAt',
      sortDir = 'desc',
      status,
      category,
      severity,
      search,
    } = query;

    const filters: Prisma.ReportWhereInput[] = [];

    if (status) filters.push({ status });
    if (category) filters.push({ category });
    if (severity) filters.push({ severity });
    if (query.assignedToMe === 'true') {
      // "My jobs" excludes cancelled reports; cancelled work is not a job to manage.
      filters.push({
        jobs: { some: { janitorId: user.id } },
        status: { not: ReportStatus.Cancelled },
      });
    }
    if (query.unassigned === 'true') {
      filters.push({ jobs: { none: { finishedAt: null } } });
    }
    if (query.activeOnly === 'true') {
      filters.push({
        jobs: { some: { janitorId: user.id } },
        status: {
          in: [ReportStatus.Accepted, ReportStatus.Repair_in_progress],
        },
      });
    }
    if (query.reassignable === 'true') {
      filters.push({ status: { in: REASSIGNABLE_STATUSES } });
    }

    const term = search?.trim();
    if (term) {
      filters.push({
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
          { location: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    // Role scope is AND-ed with the user-supplied filters so query params can
    // only narrow what the role is already allowed to see.
    filters.push(await this.roleScope(user));

    const where: Prisma.ReportWhereInput = { AND: filters };
    const orderBy: Prisma.ReportOrderByWithRelationInput[] = [
      REPORT_SORT_ORDER[sortBy](sortDir),
      // Deterministic tie-breaker keeps rows from shuffling between pages.
      { id: 'asc' },
    ];

    const [items, total] = await this.prisma.$transaction([
      this.prisma.report.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          attachments: true,
          jobs: { include: { janitor: true } },
          ...(user.role === Role.admin ? { student: true } : {}),
        },
      }),
      this.prisma.report.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  private async roleScope(user: {
    id: string;
    role: Role;
  }): Promise<Prisma.ReportWhereInput> {
    if (user.role === Role.student) {
      return { studentId: user.id };
    }

    if (user.role === Role.janitor) {
      const janitorSpecs = await this.prisma.janitorSpecialization.findMany({
        where: { janitorId: user.id },
      });
      const categories = janitorSpecs.map((s) => s.category);

      return {
        OR: [
          { status: ReportStatus.Waiting, category: { in: categories } },
          { jobs: { some: { janitorId: user.id } } },
        ],
      };
    }

    return {};
  }

  async findOne(user: { id: string; role: Role }, id: string) {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: {
        student: {
          select: { id: true, name: true, email: true, roomNumber: true },
        },
        attachments: true,
        jobs: {
          include: {
            janitor: { select: { id: true, name: true, email: true } },
            supplyRequests: { include: { items: true } },
          },
        },
        events: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { at: 'asc' },
        },
      },
    });

    if (!report) {
      throw new NotFoundException(`Report with ID ${id} not found`);
    }

    if (user.role === Role.student && report.studentId !== user.id) {
      throw new ForbiddenException('Access denied to this report');
    }

    return report;
  }

  async update(
    user: { id: string; role: Role },
    id: string,
    dto: UpdateReportDto,
  ) {
    const report = await this.findOne(user, id);

    if (user.role === Role.student) {
      if (report.status !== ReportStatus.Waiting) {
        throw new BadRequestException(
          'Cannot edit report after it has been accepted or processed',
        );
      }
      const updated = await this.prisma.$transaction(async (tx) => {
        const up = await tx.report.update({
          where: { id },
          data: {
            category: dto.category,
            title: dto.title,
            description: dto.description,
            location: dto.location,
          },
          include: { attachments: true },
        });

        const changed =
          (dto.category !== undefined && dto.category !== report.category) ||
          (dto.title !== undefined && dto.title !== report.title) ||
          (dto.description !== undefined && dto.description !== report.description) ||
          (dto.location !== undefined && dto.location !== report.location);

        if (changed) {
          await tx.reportEvent.create({
            data: reportEventData({
              reportId: id,
              actorId: user.id,
              type: ReportEventType.report_updated,
            }),
          });
        }

        return up;
      });
      void this.notifications.broadcastToRole(
        'admin',
        'report.updated',
        updated,
      );
      return updated;
    }

    if (user.role === Role.admin) {
      const updated = await this.prisma.$transaction(async (tx) => {
        const updateData: Prisma.ReportUpdateInput = {};
        const events: Prisma.ReportEventUncheckedCreateInput[] = [];

        if (dto.severity && dto.severity !== report.severity) {
          updateData.severity = dto.severity;
          events.push(
            reportEventData({
              reportId: id,
              actorId: user.id,
              type: ReportEventType.severity_change,
              fromSeverity: report.severity,
              toSeverity: dto.severity,
              comment: dto.comment,
            }),
          );
        }

        if (dto.status && dto.status !== report.status) {
          updateData.status = dto.status;
          events.push(
            reportEventData({
              reportId: id,
              actorId: user.id,
              type: ReportEventType.status_change,
              fromStatus: report.status,
              toStatus: dto.status,
              comment: dto.comment,
            }),
          );
        }

        const up = await tx.report.update({
          where: { id },
          data: updateData,
          include: { attachments: true, jobs: true },
        });

        if (events.length) {
          await tx.reportEvent.createMany({ data: events });
        }

        return up;
      });

      void this.notifications.createAndSend(
        report.studentId,
        'report.updated',
        updated,
      );
      void this.notifications.broadcastToRole(
        'admin',
        'report.updated',
        updated,
      );
      return updated;
    }

    throw new ForbiddenException('Unauthorized to update report');
  }

  async cancel(studentId: string, id: string) {
    const report = await this.findOne(
      { id: studentId, role: Role.student },
      id,
    );
    if (report.status !== ReportStatus.Waiting) {
      throw new BadRequestException('Can only cancel reports that are waiting');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const up = await tx.report.update({
        where: { id },
        data: { status: ReportStatus.Cancelled },
      });

      await tx.reportEvent.create({
        data: reportEventData({
          reportId: id,
          actorId: studentId,
          type: ReportEventType.report_cancelled,
          fromStatus: ReportStatus.Waiting,
          toStatus: ReportStatus.Cancelled,
        }),
      });

      return up;
    });

    void this.notifications.broadcastToRole('admin', 'report.updated', updated);
    return updated;
  }

  async reassign(adminId: string, reportId: string, dto: ReassignReportDto) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: { jobs: { where: { finishedAt: null } } },
    });

    if (!report) {
      throw new NotFoundException(`Report with ID ${reportId} not found`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.job.updateMany({
        where: { reportId, finishedAt: null },
        data: { finishedAt: new Date() },
      });

      let newStatus: ReportStatus = ReportStatus.Waiting;

      if (dto.newJanitorId) {
        const janitor = await tx.user.findUnique({
          where: { id: dto.newJanitorId, role: Role.janitor },
        });
        if (!janitor || !janitor.active) {
          throw new BadRequestException('Invalid or inactive janitor ID');
        }

        await tx.job.create({
          data: {
            reportId,
            janitorId: dto.newJanitorId,
            startedAt: new Date(),
          },
        });
        newStatus = ReportStatus.Accepted;
      }

      const up = await tx.report.update({
        where: { id: reportId },
        data: { status: newStatus },
        include: { jobs: { include: { janitor: true } } },
      });

      await tx.reportEvent.create({
        data: reportEventData({
          reportId,
          actorId: adminId,
          type: ReportEventType.job_reassigned,
          fromStatus: report.status,
          toStatus: newStatus,
          comment: dto.comment,
        }),
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'REASSIGN_REPORT',
          targetUserId: dto.newJanitorId,
          newValue: JSON.stringify({
            reportId,
            newStatus,
            newJanitorId: dto.newJanitorId,
          }),
        },
      });

      return up;
    });

    void this.notifications.createAndSend(
      report.studentId,
      'report.updated',
      updated,
    );
    void this.notifications.broadcastToRole('admin', 'job.reassigned', updated);
    if (dto.newJanitorId) {
      void this.notifications.createAndSend(
        dto.newJanitorId,
        'job.reassigned',
        updated,
      );
    }

    return updated;
  }

  async acceptJob(janitorId: string, reportId: string) {
    const activeJob = await this.prisma.job.findFirst({
      where: { janitorId, finishedAt: null },
    });

    if (activeJob) {
      throw new ConflictException(
        'Janitor already has an active job. Complete or pause current job first.',
      );
    }

    const job = await this.prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({ where: { id: reportId } });
      if (!report) {
        throw new NotFoundException(`Report with ID ${reportId} not found`);
      }
      if (report.status !== ReportStatus.Waiting) {
        throw new BadRequestException(
          'Report is no longer waiting for acceptance',
        );
      }

      const j = await tx.job.create({
        data: {
          reportId,
          janitorId,
          startedAt: new Date(),
        },
      });

      await tx.report.update({
        where: { id: reportId },
        data: { status: ReportStatus.Accepted },
      });

      await tx.reportEvent.create({
        data: reportEventData({
          reportId,
          actorId: janitorId,
          type: ReportEventType.job_accepted,
          fromStatus: ReportStatus.Waiting,
          toStatus: ReportStatus.Accepted,
        }),
      });

      return j;
    });

    void this.notifications.broadcastToRole('admin', 'report.updated', job);
    return job;
  }
}
