import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import type { Prisma } from '../generated/prisma/client.js';

export type NewReportEvent = Omit<
  Prisma.MaintenanceReportEventUncheckedCreateInput,
  'id' | 'at' | 'maintenanceReportId'
> & { reportId: string };

/** The only place that writes the history of reports. */
@Injectable()
export class ReportHistory {
  constructor(private readonly clock: Clock) {}

  /**
   * Must be called after all locks are held. The time is taken here, so the history is always in
   * the order in which the steps happened.
   */
  async record(
    tx: Prisma.TransactionClient,
    { reportId, ...event }: NewReportEvent,
  ): Promise<void> {
    await tx.maintenanceReportEvent.create({
      data: { ...event, maintenanceReportId: reportId, at: this.clock.now() },
    });
  }
}
