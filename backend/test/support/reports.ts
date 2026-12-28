import type { MaintenanceReport, Prisma } from '../../src/generated/prisma/client.js';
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
