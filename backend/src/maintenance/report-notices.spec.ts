import { beforeEach, expect, test, vi } from 'vitest';
import type { MaintenanceReport, Prisma } from '../generated/prisma/client.js';
import {
  aboutNewCategory,
  aboutNewReport,
  aboutNewSeverity,
  aboutNewStatus,
} from './report-notices.js';

const findMany = vi.fn();
const tx = { user: { findMany } } as unknown as Prisma.TransactionClient;
const report = {
  id: 'tap',
  title: 'Tap',
  category: 'plumbing',
  severity: 'low',
  status: 'waiting',
  reporterId: 'ana',
} as MaintenanceReport;
const heating: MaintenanceReport = { ...report, category: 'heating' };

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([{ id: 'dragan' }, { id: 'nada' }]);
});

test('a new report says only what its text needs', async () => {
  expect(await aboutNewReport(tx, report, 'ana')).toEqual([
    {
      type: 'report_created',
      payload: { reportId: 'tap', title: 'Tap', category: 'plumbing', severity: 'low' },
      recipients: ['dragan', 'nada'],
    },
  ]);
});

test('neither the one who did it nor a deactivated user is asked for', async () => {
  await aboutNewReport(tx, report, 'ana');
  await aboutNewCategory(tx, report, heating, 'nada');
  await aboutNewSeverity(tx, report, { ...report, severity: 'high' }, 'nada');

  const others = (id: string) => ({
    where: { AND: [expect.anything(), { deactivatedAt: null, id: { not: id } }] },
    select: { id: true },
  });
  expect(findMany).toHaveBeenNthCalledWith(1, others('ana'));
  // Both for the reporter and for the janitors.
  expect(findMany).toHaveBeenNthCalledWith(2, others('nada'));
  expect(findMany).toHaveBeenNthCalledWith(3, others('nada'));
  expect(findMany).toHaveBeenNthCalledWith(4, others('nada'));
});

test('the reporter hears what the severity was and what it is now', async () => {
  findMany.mockResolvedValue([{ id: 'ana' }]);

  expect(await aboutNewSeverity(tx, report, { ...report, severity: 'high' }, 'nada')).toEqual([
    {
      type: 'report_severity_changed',
      payload: { reportId: 'tap', title: 'Tap', from: 'low', to: 'high' },
      recipients: ['ana'],
    },
  ]);
});

test('the reporter hears about a new status', async () => {
  findMany.mockResolvedValue([{ id: 'ana' }]);

  expect(await aboutNewStatus(tx, report, { ...report, status: 'accepted' }, 'dragan')).toEqual([
    {
      type: 'report_status_changed',
      payload: { reportId: 'tap', title: 'Tap', status: 'accepted' },
      recipients: ['ana'],
    },
  ]);
  expect(findMany).toHaveBeenCalledExactlyOnceWith({
    where: { AND: [{ id: 'ana' }, { deactivatedAt: null, id: { not: 'dragan' } }] },
    select: { id: true },
  });
});

test('a new category is a change for the reporter and a new report for others', async () => {
  findMany.mockResolvedValueOnce([{ id: 'ana' }]).mockResolvedValueOnce([{ id: 'dragan' }]);

  expect(await aboutNewCategory(tx, report, heating, 'nada')).toEqual([
    {
      type: 'report_category_changed',
      payload: { reportId: 'tap', title: 'Tap', from: 'plumbing', to: 'heating' },
      recipients: ['ana'],
    },
    {
      type: 'report_created',
      payload: { reportId: 'tap', title: 'Tap', category: 'heating', severity: 'low' },
      recipients: ['dragan'],
    },
  ]);
});

test('a report that is not waiting is not new for anybody', async () => {
  const accepted: MaintenanceReport = { ...heating, status: 'accepted' };

  expect(await aboutNewCategory(tx, report, accepted, 'nada')).toMatchObject([
    { type: 'report_category_changed' },
  ]);
});

test('nobody hears about a value that stays the same', async () => {
  const renamed = { ...report, title: 'Drain' };

  expect(await aboutNewCategory(tx, report, renamed, 'ana')).toEqual([]);
  expect(await aboutNewSeverity(tx, report, renamed, 'ana')).toEqual([]);
  expect(await aboutNewStatus(tx, report, renamed, 'ana')).toEqual([]);
  expect(findMany).not.toHaveBeenCalled();
});
