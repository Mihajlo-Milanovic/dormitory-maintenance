import { Controller, Get, Logger } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { AppError } from '../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Access('public')
  async check(): Promise<{ status: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
      throw new AppError('DATABASE_UNAVAILABLE');
    }
    return { status: 'ok' };
  }
}
