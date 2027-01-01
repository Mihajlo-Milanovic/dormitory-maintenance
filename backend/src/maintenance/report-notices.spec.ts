import { beforeEach, expect, test, vi } from 'vitest';
import type { MaintenanceReport, Prisma } from '../generated/prisma/client.js';
import {
  aboutGivenJob,
  aboutRequestedSupplies,
  aboutReturnedReport,
  aboutSupplies,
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

const only = (id: string) => [{ id }];

test('both janitors and the reporter hear about a given job', async () => {
  findMany
    .mockResolvedValueOnce(only('mira'))
    .mockResolvedValueOnce(only('dragan'))
    .mockResolvedValueOnce(only('ana'));
  const accepted: MaintenanceReport = { ...report, status: 'accepted' };
  const paused: MaintenanceReport = { ...report, status: 'paused' };
  const jobs = { janitorId: 'mira', previousId: 'dragan' };

  expect(await aboutGivenJob(tx, paused, accepted, jobs, 'nada')).toMatchObject([
    { type: 'job_assigned', recipients: ['mira'] },
    { type: 'job_taken_away', recipients: ['dragan'] },
    { type: 'report_status_changed', recipients: ['ana'] },
  ]);
});

test('a reporter who gets or loses the job is told only that', async () => {
  const accepted: MaintenanceReport = { ...report, status: 'accepted' };
  findMany.mockResolvedValueOnce(only('ana'));
  expect(
    await aboutGivenJob(tx, report, accepted, { janitorId: 'ana', previousId: null }, 'nada'),
  ).toMatchObject([
    { type: 'job_assigned', recipients: ['ana'] },
    { type: 'job_taken_away', recipients: [] },
  ]);
});

test('every supervisor hears about a returned report, also the one who caused it', async () => {
  const paused: MaintenanceReport = { ...report, status: 'paused' };
  findMany.mockResolvedValueOnce(only('nada')).mockResolvedValueOnce(only('ana'));

  expect(await aboutReturnedReport(tx, paused, report, 'nada')).toMatchObject([
    { type: 'report_returned', recipients: ['nada'] },
    { type: 'report_status_changed', payload: { status: 'waiting' }, recipients: ['ana'] },
  ]);
  expect(findMany).toHaveBeenNthCalledWith(1, {
    where: { AND: [{ role: 'janitor_supervisor' }, { deactivatedAt: null }] },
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

test('the supervisors hear about requested supplies, and the reporter about the status', async () => {
  findMany.mockResolvedValueOnce(only('nada')).mockResolvedValueOnce(only('ana'));
  const before: MaintenanceReport = { ...report, status: 'in_progress' };
  const after: MaintenanceReport = { ...report, status: 'waiting_for_supplies' };

  expect(await aboutRequestedSupplies(tx, before, after, 'dragan')).toMatchObject([
    { type: 'supplies_requested', recipients: ['nada'] },
    { type: 'report_status_changed', recipients: ['ana'] },
  ]);
});

test('only whoever has the job now hears about ordered supplies', async () => {
  const jobs = [{ janitorId: 'mira' }];
  const news = { status: 'ordered', expectedAt: '2027-02-01' } as const;
  findMany.mockResolvedValueOnce(only('mira'));
  const waiting: MaintenanceReport = { ...report, status: 'waiting_for_supplies' };

  expect(await aboutSupplies(tx, { ...waiting, jobs }, news, 'nada')).toEqual([
    {
      type: 'supplies_updated',
      payload: { reportId: 'tap', title: 'Tap', ...news },
      recipients: ['mira'],
    },
  ]);
  // The report was returned, so the earlier janitor no longer has it.
  expect(await aboutSupplies(tx, { ...report, jobs }, news, 'nada')).toEqual([]);
});
