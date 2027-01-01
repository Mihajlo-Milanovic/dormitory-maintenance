import { beforeEach, expect, test, vi } from 'vitest';
import type { User } from '../generated/prisma/client.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ReportHistory } from './report-history.js';
import { ReportsService } from './reports.service.js';

const now = new Date('2026-12-28T10:00:00Z');
const table = {
  findFirst: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
};
const findUser = vi.fn();
const groupBy = vi.fn();
const rejectOpen = vi.fn();
const record = vi.fn();
const save = vi.fn();
const deliver = vi.fn();
const prisma = {
  $queryRaw: vi.fn(),
  $transaction: (work: unknown) =>
    typeof work === 'function'
      ? (work as (tx: unknown) => unknown)(prisma)
      : Promise.all(work as []),
  user: { findUniqueOrThrow: findUser, findMany: vi.fn().mockResolvedValue([{ id: 'dragan' }]) },
  janitorSpecialization: { findMany: vi.fn().mockResolvedValue([]) },
  maintenanceReport: table,
  job: { groupBy },
  supplyRequest: { updateMany: rejectOpen },
};
const service = new ReportsService(
  prisma as unknown as PrismaService,
  { record } as unknown as ReportHistory,
  { save, deliver } as unknown as NotificationsService,
  { now: () => now },
  { REPORT_LIMIT_DAY: 2 },
);

const ana = { id: 'ana', role: 'student' } as User;
const nada = { id: 'nada', role: 'janitor_supervisor' } as User;
const values = {
  category: 'plumbing',
  title: 'Tap',
  description: 'It leaks.',
  location: 'Room 204',
  severity: 'low',
} as const;
const report = {
  ...values,
  id: 'tap',
  reporterId: 'ana',
  status: 'waiting',
  createdAt: now,
  events: [],
  jobs: [],
  supplyRequests: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  table.findFirst.mockResolvedValue(report);
  table.create.mockResolvedValue(report);
  table.update.mockImplementation(({ data }: { data: object }) =>
    Promise.resolve({ ...report, ...data }),
  );
  save.mockResolvedValue(['saved']);
  table.count.mockResolvedValue(0);
  findUser.mockResolvedValue({ deactivatedAt: null });
});

test('the limit counts the last 24 hours', async () => {
  table.count.mockResolvedValue(1);
  await service.create(ana, values);
  expect(table.count).toHaveBeenCalledWith({
    where: { reporterId: 'ana', createdAt: { gt: new Date('2026-12-27T10:00:00Z') } },
  });
  expect(record).toHaveBeenCalledOnce();

  table.count.mockResolvedValue(2);
  await expect(service.create(ana, values)).rejects.toThrow('TOO_MANY_REPORTS');
  expect(table.create).toHaveBeenCalledOnce();
});

test('someone deactivated while the request waited cannot create a report', async () => {
  findUser.mockResolvedValue({ deactivatedAt: now });

  await expect(service.create(ana, values)).rejects.toThrow('NOT_LOGGED_IN');
  expect(table.create).not.toHaveBeenCalled();
});

test('an edit saves only the fields that were sent', async () => {
  await service.update(ana, 'tap', { title: 'Broken tap', severity: 'low', category: 'other' });

  expect(table.update).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'tap' },
    data: { title: 'Broken tap', severity: 'low', category: 'other' },
  });
  // The severity is the same, so the event does not mention it.
  expect(record).toHaveBeenCalledExactlyOnceWith(prisma, {
    reportId: 'tap',
    actorId: 'ana',
    eventType: 'report_updated',
    fromCategory: 'plumbing',
    toCategory: 'other',
  });
});

test('changes are announced after they are saved', async () => {
  await service.create(ana, values);
  await service.update(ana, 'tap', { category: 'other', title: 'Drain' });
  await service.changeCategory(nada, 'tap', 'heating', null);
  await service.changeSeverity(nada, 'tap', 'high', null);

  const notices = save.mock.calls.map(([, saved]) => saved as { type: string; payload: object }[]);
  expect(notices.map((list) => list.map(({ type }) => type))).toEqual([
    ['report_created'],
    ['report_category_changed', 'report_created'],
    ['report_category_changed', 'report_created'],
    ['report_severity_changed'],
  ]);
  // The values after the change.
  expect(notices[1]?.[1]?.payload).toMatchObject({ category: 'other', title: 'Drain' });
  expect(deliver).toHaveBeenCalledTimes(4);
  expect(deliver).toHaveBeenCalledWith(['saved']);
});

test('nothing is saved when nothing changes', async () => {
  await service.update(ana, 'tap', {});
  await service.update(ana, 'tap', { ...values });
  await service.changeSeverity(nada, 'tap', 'low', 'Same');
  await service.changeCategory(nada, 'tap', 'plumbing', null);

  expect(table.update).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();
});

test('a refused action saves nothing', async () => {
  table.findFirst.mockResolvedValue({ ...report, status: 'finished' });
  await expect(service.cancel(ana, 'tap', null)).rejects.toThrow('REPORT_NOT_WAITING');
  await expect(service.changeSeverity(nada, 'tap', 'high', null)).rejects.toThrow('REPORT_CHANGED');
  await expect(service.changeCategory(ana, 'tap', 'other', null)).rejects.toThrow('FORBIDDEN');

  table.findFirst.mockResolvedValue(null);
  await expect(service.cancel(ana, 'tap', null)).rejects.toThrow('NOT_FOUND');
  await expect(service.get(ana, 'tap')).rejects.toThrow('NOT_FOUND');
  expect(table.update).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

test('four views belong to one role each', async () => {
  const query = { page: 1, pageSize: 25 };

  await expect(service.list(ana, { ...query, view: 'all' })).rejects.toThrow('FORBIDDEN');
  for (const view of ['waiting', 'current', 'earlier'] as const) {
    await expect(service.list(nada, { ...query, view })).rejects.toThrow('FORBIDDEN');
  }
  expect(table.findMany).not.toHaveBeenCalled();
});

test('earlier jobs keep the order in which they ended', async () => {
  const dragan = { id: 'dragan', role: 'janitor' } as User;
  groupBy.mockResolvedValue([{ maintenanceReportId: 'b' }, { maintenanceReportId: 'a' }]);
  table.findMany.mockResolvedValue([
    { ...report, id: 'a' },
    { ...report, id: 'b' },
  ]);
  table.count.mockResolvedValue(12);

  const list = await service.list(dragan, { view: 'earlier', page: 2, pageSize: 10 });

  expect(list).toMatchObject({ total: 12, items: [{ id: 'b' }, { id: 'a' }] });
  expect(groupBy).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ skip: 10, take: 10 }));
});
