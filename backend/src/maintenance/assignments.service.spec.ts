import { beforeEach, expect, test, vi } from 'vitest';
import type { User } from '../generated/prisma/client.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AssignmentsService } from './assignments.service.js';
import type { JobChanges } from './job-changes.js';
import type { ReportsService } from './reports.service.js';

const lock = vi.fn();
const findReport = vi.fn();
const findUsers = vi.fn();
const lockWithActive = vi.fn();
const changeStatus = vi.fn();
const give = vi.fn();
const save = vi.fn();
const deliver = vi.fn();
const client = {
  $queryRaw: lock,
  user: { findMany: findUsers },
  maintenanceReport: { findFirst: findReport },
};
const service = new AssignmentsService(
  {
    ...client,
    $transaction: (work: (tx: unknown) => unknown) => work(client),
  } as unknown as PrismaService,
  { get: vi.fn().mockResolvedValue('details') } as unknown as ReportsService,
  { lockWithActive, changeStatus, give } as unknown as JobChanges,
  { save, deliver } as unknown as NotificationsService,
);

const nada = { id: 'nada', role: 'janitor_supervisor' } as User;
const tap = {
  id: 'tap',
  title: 'Tap',
  reporterId: 'ana',
  category: 'plumbing',
  supplyRequests: [],
};
const drain = { ...tap, id: 'drain', title: 'Drain', status: 'in_progress' };
const person = (id: string, lastName: string, statuses: string[] = []) => ({
  id,
  firstName: 'Test',
  lastName,
  jobs: statuses.map((status) => ({
    createdAt: new Date(),
    endedAt: null,
    maintenanceReport: { status },
  })),
});
const request = { janitorId: 'mira', currentJanitorId: null, comment: 'Quickly' };

beforeEach(() => {
  vi.clearAllMocks();
  findReport.mockResolvedValue({ ...tap, status: 'waiting', jobs: [] });
  findUsers.mockResolvedValue([person('mira', 'Mirić')]);
  lockWithActive.mockResolvedValue(null);
  give.mockResolvedValue({ ...tap, status: 'accepted' });
  changeStatus.mockResolvedValue({ ...drain, status: 'paused' });
  save.mockResolvedValue(['saved']);
});

test('those who can start first are first, and names are in Serbian order', async () => {
  findReport.mockResolvedValue({
    ...tap,
    status: 'accepted',
    jobs: [{ janitorId: 'current' }],
  });
  findUsers.mockResolvedValue([
    person('active', 'Anić', ['in_progress']),
    person('two', 'Anić', ['paused', 'paused']),
    person('z', 'Žikić'),
    person('current', 'Anić', ['accepted']),
    person('c', 'Cvetić'),
    person('ch', 'Čolić'),
    person('d', 'Dakić'),
  ]);

  const janitors = await service.janitors(nada, 'tap');
  expect(janitors.map(({ id }) => id)).toEqual(['c', 'ch', 'd', 'z', 'two', 'active']);
  expect(janitors.at(-1)).toEqual({
    id: 'active',
    firstName: 'Test',
    lastName: 'Anić',
    unfinishedJobs: 1,
    hasActiveJob: true,
  });
});

test('the janitors are locked before the reports, and everyone is told after saving', async () => {
  expect(await service.assign(nada, 'tap', request)).toBe('details');

  const order = [lock, lockWithActive, give, save, deliver].map(
    (step) => step.mock.invocationCallOrder[0] ?? 0,
  );
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(order[0]).toBeGreaterThan(0);
  expect(give.mock.lastCall?.slice(3)).toEqual([
    'mira',
    { eventType: 'job_assigned', comment: 'Quickly' },
  ]);
  expect(changeStatus).not.toHaveBeenCalled();
  expect(deliver).toHaveBeenCalledExactlyOnceWith(['saved']);
});

test('the active job is paused without the comment', async () => {
  lockWithActive.mockResolvedValue(drain);
  await service.assign(nada, 'tap', request);

  expect(changeStatus.mock.lastCall?.slice(1)).toEqual([
    'nada',
    drain,
    'paused',
    { eventType: 'job_paused', pauseReason: 'urgent_job' },
  ]);
});

test('nothing is paused while the assigned report waits for supplies', async () => {
  lockWithActive.mockResolvedValue(drain);
  const supplyRequests = [{ status: 'requested' }];
  findReport.mockResolvedValue({ ...tap, status: 'waiting', jobs: [], supplyRequests });
  await service.assign(nada, 'tap', request);

  expect(give).toHaveBeenCalledOnce();
  expect(changeStatus).not.toHaveBeenCalled();
});

test.each([
  ['someone else has the job', 'REPORT_CHANGED', { status: 'paused', jobs: [{ janitorId: 'x' }] }],
  ['the repair is finished', 'REPORT_CHANGED', { status: 'finished', jobs: [] }],
])('nothing changes when %s', async (_, code, state) => {
  findReport.mockResolvedValue({ ...tap, ...state });

  await expect(service.assign(nada, 'tap', request)).rejects.toThrow(code);
  expect(give).not.toHaveBeenCalled();
});

test('only an available janitor gets the job', async () => {
  findUsers.mockResolvedValue([person('dragan', 'Domarić')]);

  await expect(service.assign(nada, 'tap', request)).rejects.toThrow('JANITOR_NOT_AVAILABLE');
  expect(give).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});
