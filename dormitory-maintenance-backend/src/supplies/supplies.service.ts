import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UpdateSupplyRequestDto } from './dto/update-supply-request.dto.js';
import { Role } from '@prisma/client';
import { ReportEventType, reportEventData } from '../reports/report-event.types.js';

@Injectable()
export class SuppliesService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async findAll(user: { id: string; role: Role }) {
    if (user.role === Role.janitor) {
      return this.prisma.supplyRequest.findMany({
        where: { janitorId: user.id },
        include: { items: true, job: { include: { report: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (user.role === Role.admin) {
      return this.prisma.supplyRequest.findMany({
        include: {
          items: true,
          janitor: { select: { id: true, name: true, email: true } },
          job: { include: { report: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    throw new ForbiddenException('Unauthorized to view supply requests');
  }

  async update(adminId: string, id: string, dto: UpdateSupplyRequestDto) {
    const supplyRequest = await this.prisma.supplyRequest.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!supplyRequest) {
      throw new NotFoundException(`Supply request with ID ${id} not found`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.supplyRequest.update({
        where: { id },
        data: {
          status: dto.status,
          arrivalAt: dto.arrivalAt ? new Date(dto.arrivalAt) : undefined,
        },
        include: { items: true, job: { include: { report: true } }, janitor: true },
      });

      const statusChanged = dto.status !== undefined && dto.status !== supplyRequest.status;
      const arrivalChanged =
        dto.arrivalAt !== undefined &&
        new Date(dto.arrivalAt).getTime() !== supplyRequest.arrivalAt?.getTime();

      if (statusChanged || arrivalChanged) {
        await tx.reportEvent.create({
          data: reportEventData({
            reportId: supplyRequest.job.reportId,
            actorId: adminId,
            type: ReportEventType.supply_updated,
            comment: dto.comment,
          }),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: 'UPDATE_SUPPLY_REQUEST',
          newValue: JSON.stringify(dto),
        },
      });

      return u;
    });

    void this.notifications.createAndSend(
      updated.janitorId,
      'supply.updated',
      updated,
    );
    void this.notifications.broadcastToRole('admin', 'supply.updated', updated);

    return updated;
  }
}
