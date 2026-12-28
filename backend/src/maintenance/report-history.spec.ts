import { expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { ReportHistory } from './report-history.js';

test('an event gets the time at which it is written', async () => {
  const create = vi.fn();
  const now = vi.fn();
  const history = new ReportHistory({ now });
  const at = new Date('2026-12-28T10:00:00Z');
  now.mockReturnValue(at);

  await history.record(
    { maintenanceReportEvent: { create } } as unknown as Prisma.TransactionClient,
    { reportId: 'tap', actorId: 'ana', eventType: 'report_cancelled', comment: 'Fixed' },
  );

  expect(create).toHaveBeenCalledExactlyOnceWith({
    data: {
      maintenanceReportId: 'tap',
      actorId: 'ana',
      eventType: 'report_cancelled',
      comment: 'Fixed',
      at,
    },
  });
});
