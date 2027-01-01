import {
  orderSuppliesSchema,
  pagingSchema,
  rejectSuppliesSchema,
  type OrderSupplies,
  type Paging,
  type RejectSupplies,
  type SupplyRequestInList,
  type SupplyRequestList,
} from '@dormitory/shared';
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { SupplyRequestsService } from './supply-requests.service.js';

/** What the supervisor does with requests. Janitors ask for supplies on a report. */
@Controller('supply-requests')
@Access(['janitor_supervisor'])
export class SupplyRequestsController {
  constructor(private readonly requests: SupplyRequestsService) {}

  @Get()
  list(@Query({ schema: pagingSchema }) paging: Paging): Promise<SupplyRequestList> {
    return this.requests.list(paging);
  }

  /** Also changes the expected day of supplies that are already ordered. */
  @Post(':id/order')
  @HttpCode(200)
  order(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: orderSuppliesSchema }) { expectedAt }: OrderSupplies,
  ): Promise<SupplyRequestInList> {
    return this.requests.order(caller, id, expectedAt);
  }

  @Post(':id/deliver')
  @HttpCode(200)
  deliver(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
  ): Promise<SupplyRequestInList> {
    return this.requests.deliver(caller, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: rejectSuppliesSchema }) { reason }: RejectSupplies,
  ): Promise<SupplyRequestInList> {
    return this.requests.reject(caller, id, reason);
  }
}
