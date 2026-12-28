import {
  pagingSchema,
  readAllSchema,
  type NotificationList,
  type Paging,
  type ReadAll,
} from '@dormitory/shared';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { NotificationsService } from './notifications.service.js';

/** Everyone sees and changes only their own notifications. */
@Controller('notifications')
@Access('logged-in')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() caller: User,
    @Query({ schema: pagingSchema }) paging: Paging,
  ): Promise<NotificationList> {
    return this.notifications.list(caller.id, paging);
  }

  @Post('read-all')
  @HttpCode(204)
  readAll(
    @CurrentUser() caller: User,
    @Body({ schema: readAllSchema }) { until }: ReadAll,
  ): Promise<void> {
    return this.notifications.readAll(caller.id, new Date(until));
  }

  @Post(':id/read')
  @HttpCode(204)
  read(@CurrentUser() caller: User, @Param('id', IdPipe) id: string): Promise<void> {
    return this.notifications.read(caller.id, id);
  }
}
