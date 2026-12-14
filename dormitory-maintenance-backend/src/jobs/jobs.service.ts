import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UpdateJobDto } from './dto/update-job.dto.js';
import { CreateSupplyRequestDto } from './dto/create-supply-request.dto.js';
import { ReportStatus } from '@prisma/client';
import { ReportEventType, reportEventData } from '../reports/report-event.types.js';

@Injectable()
export class JobsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async update(janitorId: string, jobId: string, dto: UpdateJobDto) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { report: true },
    });

    if (!job) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    if (job.janitorId !== janitorId) {
      throw new ForbiddenException('Job is not assigned to this janitor');
    }

    const updatedJob = await this.prisma.$transaction(async (tx) => {
      const updateData: any = {};
      if (dto.estimateMinutes !== undefined) {
        updateData.estimateMinutes = dto.estimateMinutes;
        if (dto.estimateMinutes !== job.estimateMinutes) {
          await tx.reportEvent.create({
            data: reportEventData({
              reportId: job.reportId,
              actorId: janitorId,
              type: ReportEventType.time_estimate_updated,
              comment: dto.comment,
            }),
          });
        }
      }

      if (dto.status && dto.status !== job.report.status) {
        if (
          dto.status !== ReportStatus.Repair_in_progress &&
          dto.status !== ReportStatus.Finished &&
          dto.status !== ReportStatus.Accepted
        ) {
          throw new BadRequestException('Invalid status transition for job');
        }

        await tx.report.update({
          where: { id: job.reportId },
          data: { status: dto.status },
        });

        if (dto.status === ReportStatus.Finished) {
          updateData.finishedAt = new Date();
        }

        const type =
          dto.status === ReportStatus.Repair_in_progress
            ? ReportEventType.job_started
            : dto.status === ReportStatus.Finished
              ? ReportEventType.job_finished
              : ReportEventType.status_change;

        await tx.reportEvent.create({
          data: reportEventData({
            reportId: job.reportId,
            actorId: janitorId,
            type,
            fromStatus: job.report.status,
            toStatus: dto.status,
            comment: dto.comment,
          }),
        });
      }

      const up = await tx.job.update({
        where: { id: jobId },
        data: updateData,
        include: {
          report: { include: { attachments: true } },
          supplyRequests: { include: { items: true } },
        },
      });

      return up;
    });

    void this.notifications.broadcastToRole(
      'admin',
      'report.updated',
      updatedJob,
    );
    void this.notifications.createAndSend(
      job.report.studentId,
      'report.updated',
      updatedJob,
    );

    return updatedJob;
  }

  async createSupplyRequest(
    janitorId: string,
    jobId: string,
    dto: CreateSupplyRequestDto,
  ) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { report: true },
    });

    if (!job) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    if (job.janitorId !== janitorId) {
      throw new ForbiddenException('Job is not assigned to this janitor');
    }

    const supplyRequest = await this.prisma.$transaction(async (tx) => {
      const sr = await tx.supplyRequest.create({
        data: {
          jobId,
          janitorId,
          justification: dto.justification,
          items: {
            create: dto.items.map((item) => ({
              item: item.item,
              quantity: item.quantity,
              unit: item.unit,
            })),
          },
        },
        include: {
          items: true,
          job: { include: { report: true } },
          janitor: { select: { id: true, name: true, email: true } },
        },
      });

      const statusChanged = job.report.status !== ReportStatus.Waiting_for_supplies;
      if (statusChanged) {
        await tx.report.update({
          where: { id: job.reportId },
          data: { status: ReportStatus.Waiting_for_supplies },
        });
      }

      await tx.reportEvent.create({
        data: reportEventData({
          reportId: job.reportId,
          actorId: janitorId,
          type: ReportEventType.supply_requested,
          fromStatus: statusChanged ? job.report.status : undefined,
          toStatus: statusChanged ? ReportStatus.Waiting_for_supplies : undefined,
          comment: dto.justification,
        }),
      });

      return sr;
    });

    void this.notifications.broadcastToRole(
      'admin',
      'supply.updated',
      supplyRequest,
    );
    void this.notifications.createAndSend(
      janitorId,
      'supply.updated',
      supplyRequest,
    );

    return supplyRequest;
  }
}
