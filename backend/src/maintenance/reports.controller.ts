import {
  cancelReportSchema,
  changeCategorySchema,
  changeSeveritySchema,
  createReportSchema,
  reportQuerySchema,
  updateReportSchema,
  type CancelReport,
  type ChangeCategory,
  type ChangeSeverity,
  type CreateReport,
  type ReportDetails,
  type ReportList,
  type ReportQuery,
  type UpdateReport,
} from '@dormitory/shared';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { ReportsService } from './reports.service.js';

/** The role is checked here, and the access to one report in the service. */
@Controller('reports')
@Access('logged-in')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  list(
    @CurrentUser() caller: User,
    @Query({ schema: reportQuerySchema }) query: ReportQuery,
  ): Promise<ReportList> {
    return this.reports.list(caller, query);
  }

  @Get(':id')
  get(@CurrentUser() caller: User, @Param('id', IdPipe) id: string): Promise<ReportDetails> {
    return this.reports.get(caller, id);
  }

  @Post()
  create(
    @CurrentUser() caller: User,
    @Body({ schema: createReportSchema }) data: CreateReport,
  ): Promise<ReportDetails> {
    return this.reports.create(caller, data);
  }

  @Patch(':id')
  update(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: updateReportSchema }) data: UpdateReport,
  ): Promise<ReportDetails> {
    return this.reports.update(caller, id, data);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: cancelReportSchema }) { comment }: CancelReport,
  ): Promise<ReportDetails> {
    return this.reports.cancel(caller, id, comment);
  }

  @Post(':id/severity')
  @HttpCode(200)
  @Access(['janitor_supervisor'])
  changeSeverity(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: changeSeveritySchema }) { severity, comment }: ChangeSeverity,
  ): Promise<ReportDetails> {
    return this.reports.changeSeverity(caller, id, severity, comment);
  }

  @Post(':id/category')
  @HttpCode(200)
  @Access(['janitor_supervisor'])
  changeCategory(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: changeCategorySchema }) { category, comment }: ChangeCategory,
  ): Promise<ReportDetails> {
    return this.reports.changeCategory(caller, id, category, comment);
  }
}
