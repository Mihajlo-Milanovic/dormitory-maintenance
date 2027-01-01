import {
  assignJobSchema,
  type AssignJob,
  type AvailableJanitor,
  type ReportDetails,
} from '@dormitory/shared';
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { AssignmentsService } from './assignments.service.js';

@Controller('reports')
@Access(['janitor_supervisor'])
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get(':id/janitors')
  janitors(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
  ): Promise<AvailableJanitor[]> {
    return this.assignments.janitors(caller, id);
  }

  /** Also takes the job away from whoever has it. */
  @Post(':id/assign')
  @HttpCode(200)
  assign(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: assignJobSchema }) data: AssignJob,
  ): Promise<ReportDetails> {
    return this.assignments.assign(caller, id, data);
  }
}
