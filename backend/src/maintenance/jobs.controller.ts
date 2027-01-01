import {
  jobStepSchema,
  requestSuppliesSchema,
  setEstimateSchema,
  type JobStep,
  type ReportDetails,
  type RequestSupplies,
  type SetEstimate,
} from '@dormitory/shared';
import { Body, Controller, HttpCode, Param, Post, Put } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { JobsService } from './jobs.service.js';

/** What a janitor does with a report. The service checks whether the job is theirs. */
@Controller('reports')
@Access(['janitor'])
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post(':id/accept')
  @HttpCode(200)
  accept(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: jobStepSchema }) { comment }: JobStep,
  ): Promise<ReportDetails> {
    return this.jobs.accept(caller, id, comment);
  }

  @Post(':id/start')
  @HttpCode(200)
  start(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: jobStepSchema }) { comment }: JobStep,
  ): Promise<ReportDetails> {
    return this.jobs.start(caller, id, comment);
  }

  @Post(':id/finish')
  @HttpCode(200)
  finish(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: jobStepSchema }) { comment }: JobStep,
  ): Promise<ReportDetails> {
    return this.jobs.finish(caller, id, comment);
  }

  @Post(':id/supply-requests')
  @HttpCode(200)
  requestSupplies(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: requestSuppliesSchema }) data: RequestSupplies,
  ): Promise<ReportDetails> {
    return this.jobs.requestSupplies(caller, id, data);
  }

  @Put(':id/estimate')
  setEstimate(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: setEstimateSchema }) data: SetEstimate,
  ): Promise<ReportDetails> {
    return this.jobs.setEstimate(caller, id, data);
  }
}
