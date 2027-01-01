import type { ReportStatus } from '@dormitory/shared';
import type {
  MaintenanceReport,
  Prisma,
  SupplyRequest,
} from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import type { TestApp } from './app.js';

/** What a user fills in for a new report. */
export const REPORT = {
  category: 'plumbing',
  title: 'Leaking tap',
  description: 'The tap does not close.',
  location: 'Room 204',
  severity: 'medium',
} as const;

/** A report saved directly, without a history. */
export async function createReport(
  app: TestApp,
  reporterId: string,
  data: Partial<Prisma.MaintenanceReportUncheckedCreateInput> = {},
): Promise<MaintenanceReport> {
  return app.nest
    .get(PrismaService)
    .maintenanceReport.create({ data: { ...REPORT, reporterId, ...data } });
}

/** A report on which a janitor has a job, or had one if it is finished. Without a history. */
export async function createJob(
  app: TestApp,
  reporterId: string,
  janitorId: string,
  status: Exclude<ReportStatus, 'waiting' | 'cancelled'>,
  data: Partial<Prisma.MaintenanceReportUncheckedCreateInput> = {},
): Promise<MaintenanceReport> {
  const now = new Date();
  return createReport(app, reporterId, {
    status,
    jobs: {
      create: {
        janitorId,
        createdAt: now,
        startedAt: status === 'accepted' ? null : now,
        endedAt: status === 'finished' ? now : null,
      },
    },
    ...data,
  });
}

/** Supplies that a janitor asked for. Saved directly, without a history. */
export async function createSupplyRequest(
  app: TestApp,
  reportId: string,
  janitorId: string,
  data: Partial<Prisma.SupplyRequestUncheckedCreateInput> = {},
): Promise<SupplyRequest> {
  return app.nest.get(PrismaService).supplyRequest.create({
    data: {
      maintenanceReportId: reportId,
      janitorId,
      createdAt: new Date(),
      items: { create: { name: 'Washer', quantity: 2 } },
      ...data,
    },
  });
}
