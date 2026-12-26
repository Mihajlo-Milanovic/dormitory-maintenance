import {
  emailChangeSchema,
  updateMeSchema,
  type EmailChangeRequest,
  type EmailChangeResult,
  type Me,
  type UpdateMe,
} from '@dormitory/shared';
import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { EmailChangeService } from '../auth/email-change.service.js';
import { toMe } from '../auth/to-me.js';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('me')
@Access('logged-in')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailChange: EmailChangeService,
  ) {}

  @Get()
  read(@CurrentUser() user: User): Me {
    return toMe(user);
  }

  @Patch()
  async update(
    @CurrentUser() { id }: User,
    @Body({ schema: updateMeSchema }) data: UpdateMe,
  ): Promise<Me> {
    return toMe(await this.prisma.user.update({ where: { id }, data }));
  }

  @Post('email-change')
  @HttpCode(200)
  async requestEmailChange(
    @CurrentUser() user: User,
    @Body({ schema: emailChangeSchema }) { newEmail }: EmailChangeRequest,
  ): Promise<EmailChangeResult> {
    return { emailSent: await this.emailChange.request(user, newEmail) };
  }
}
