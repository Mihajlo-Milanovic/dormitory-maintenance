import type {
  LiveNotification,
  Notification,
  NotificationContent,
  NotificationList,
  Paging,
} from '@dormitory/shared';
import { Injectable, Logger } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import type { Notification as Row, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LiveGateway } from './live.gateway.js';

/** What happened, and the ids of the users who should know. */
export type NewNotification = NotificationContent & { recipients: string[] };

export interface SavedNotification {
  userId: string;
  notification: Notification;
}

/**
 * Other modules say only what happened and who should know. Another way of delivery, such as email,
 * can be added here without changing them.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly live: LiveGateway,
  ) {}

  /**
   * Belongs in the transaction with the change, so neither is ever saved without the other. After
   * the transaction, give the result to `deliver`.
   */
  async save(
    tx: Prisma.TransactionClient,
    notifications: NewNotification[],
  ): Promise<SavedNotification[]> {
    const createdAt = this.clock.now();
    const data = notifications.flatMap(({ recipients, type, payload }) =>
      recipients.map((userId) => ({ userId, type, payload: { ...payload }, createdAt })),
    );
    if (data.length === 0) {
      return [];
    }
    const rows = await tx.notification.createManyAndReturn({ data });
    return rows.map((row) => ({ userId: row.userId, notification: toNotification(row) }));
  }

  /**
   * Sends saved notifications to those who are online. The others find them later, so a failure
   * here must not turn a saved change into an error.
   */
  async deliver(saved: SavedNotification[]): Promise<void> {
    const online = saved.filter(({ userId }) => this.live.isOnline(userId));
    if (online.length === 0) {
      return;
    }
    try {
      const counts = await this.prisma.notification.groupBy({
        by: ['userId'],
        where: { userId: { in: online.map(({ userId }) => userId) }, readAt: null },
        _count: true,
      });
      const unread = new Map(counts.map(({ userId, _count }) => [userId, _count]));
      await this.live.send(
        online.map(({ userId, notification }) => {
          const message: LiveNotification = { notification, unread: unread.get(userId) ?? 0 };
          return { userId, message };
        }),
      );
    } catch (error) {
      this.logger.error('Saved notifications could not be sent live.', error);
    }
  }

  async list(userId: string, { page, pageSize }: Paging): Promise<NotificationList> {
    const [rows, total, unread] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items: rows.map(toNotification), total, unread };
  }

  /** Reading it again keeps the first time. */
  async read(userId: string, id: string): Promise<void> {
    const found = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!found) {
      throw new AppError('NOT_FOUND');
    }
    await this.markAsRead({ id, userId });
  }

  /** `until` is included. Notifications that arrived after it stay unread. */
  async readAll(userId: string, until: Date): Promise<void> {
    await this.markAsRead({ userId, createdAt: { lte: until } });
  }

  private async markAsRead(where: Prisma.NotificationWhereInput): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { ...where, readAt: null },
      data: { readAt: this.clock.now() },
    });
  }
}

function toNotification({ id, type, payload, readAt, createdAt }: Row): Notification {
  return {
    id,
    // Only `save` writes the payload, and there it always belongs to the type.
    ...({ type, payload } as unknown as NotificationContent),
    readAt: readAt?.toISOString() ?? null,
    createdAt: createdAt.toISOString(),
  };
}
