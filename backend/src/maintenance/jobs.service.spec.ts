import { beforeEach, expect, test, vi } from 'vitest';
import type { User } from '../generated/prisma/client.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { JobChanges } from './job-changes.js';
import { JobsService } from './jobs.service.js';
import type { ReportHistory } from './report-history.js';
import type { ReportsService } from './reports.service.js';

const now = new Date('2027-01-01T10:00:00Z');
const findReport = vi.fn<(query: unknown) => unknown>();
const findActive = vi.fn<() => unknown>();
const updateReport = vi.fn();
const createJob = vi.fn();
const updateJob = vi.fn();
const createRequest = vi.fn();
const findUser = vi.fn();
const lock = vi.fn();
const record = vi.fn();
const save = vi.fn();
const deliver = vi.fn();
const tx = {
  $queryRaw: lock,
  user: {
    findUniqueOrThrow: findUser,
    findMany: vi.fn().mockResolvedValue([{ id: 'ana' }]),
  },
  janitorSpecialization: { findMany: vi.fn().mockResolvedValue([{ category: 'plumbing' }]) },
  maintenanceReport: {
    // Only the search for the other active job selects fields.
    findFirst: (query: { select?: object }) => (query.select ? findActive() : findReport(query)),
    findUniqueOrThrow: () => findActive(),
    update: updateReport,
  },
  job: { create: createJob, updateMany: updateJob },
  supplyRequest: { create: createRequest },
};
const history = { record } as unknown as ReportHistory;
const service = new JobsService(
  { $transaction: (work: (client: unknown) => unknown) => work(tx) } as unknown as PrismaService,
  { get: vi.fn().mockResolvedValue('details') } as unknown as ReportsService,
  history,
  new JobChanges(history, { now: () => now }),
  { save, deliver } as unknown as NotificationsService,
  { now: () => now },
);

const dragan = { id: 'dragan', role: 'janitor' } as User;
const tap = {
  id: 'tap',
  title: 'Tap',
  reporterId: 'ana',
  category: 'plumbing',
  supplyRequests: [],
};
const drain = { ...tap, id: 'drain', title: 'Drain', status: 'in_progress' };
const job = { janitorId: 'dragan', startedAt: null, estimateValue: null, estimateUnit: null };
const current = { where: { maintenanceReportId: 'tap', endedAt: null } };

const has = (status: string, change: object = {}) =>
  findReport.mockResolvedValue({ ...tap, status, jobs: [{ ...job, ...change }] });

beforeEach(() => {
  vi.clearAllMocks();
  findUser.mockResolvedValue({ deactivatedAt: null });
  findActive.mockResolvedValue(null);
  findReport.mockResolvedValue({ ...tap, status: 'waiting', jobs: [] });
  updateReport.mockImplementation(({ where, data }: { where: object; data: object }) =>
    Promise.resolve({ ...tap, ...where, ...data }),
  );
  save.mockResolvedValue(['saved']);
});

test('accepting creates the job and tells the reporter', async () => {
  expect(await service.accept(dragan, 'tap', 'On my way')).toBe('details');

  expect(createJob).toHaveBeenCalledExactlyOnceWith({
    data: { maintenanceReportId: 'tap', janitorId: 'dragan', createdAt: now },
  });
  expect(record).toHaveBeenCalledExactlyOnceWith(tx, {
    reportId: 'tap',
    actorId: 'dragan',
    eventType: 'job_accepted',
    fromStatus: 'waiting',
    toStatus: 'accepted',
    janitorId: 'dragan',
    comment: 'On my way',
  });
  expect(save).toHaveBeenCalledExactlyOnceWith(tx, [
    {
      type: 'report_status_changed',
      payload: { reportId: 'tap', title: 'Tap', status: 'accepted' },
      recipients: ['ana'],
    },
  ]);
  expect(deliver).toHaveBeenCalledExactlyOnceWith(['saved']);
});

test('the state of the report is checked before the active job', async () => {
  findActive.mockResolvedValue(drain);
  await expect(service.accept(dragan, 'tap', null)).rejects.toThrow('ACTIVE_JOB_EXISTS');

  has('accepted', { janitorId: 'mira' });
  await expect(service.accept(dragan, 'tap', null)).rejects.toThrow('REPORT_TAKEN');
  expect(createJob).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

test('the other job is paused with an explanation, and the comment is not copied', async () => {
  has('accepted');
  findActive.mockResolvedValue(drain);
  await service.start(dragan, 'tap', 'This is worse');

  expect(record.mock.calls.map(([, event]) => event as unknown)).toEqual([
    {
      reportId: 'drain',
      actorId: 'dragan',
      eventType: 'job_paused',
      fromStatus: 'in_progress',
      toStatus: 'paused',
      pauseReason: 'other_job',
    },
    {
      reportId: 'tap',
      actorId: 'dragan',
      eventType: 'job_started',
      fromStatus: 'accepted',
      toStatus: 'in_progress',
      comment: 'This is worse',
    },
  ]);
  // The janitor first, and then both reports together.
  expect(lock.mock.calls.map(([, ids]) => ids as unknown)).toEqual([['dragan'], ['tap', 'drain']]);
});

test('the time of the first start is kept', async () => {
  has('accepted');
  await service.start(dragan, 'tap', null);
  expect(updateJob).toHaveBeenCalledExactlyOnceWith({ ...current, data: { startedAt: now } });

  has('paused', { startedAt: new Date('2026-12-31T10:00:00Z') });
  await service.start(dragan, 'tap', null);
  expect(updateJob).toHaveBeenCalledOnce();
  expect(record).toHaveBeenLastCalledWith(
    tx,
    expect.objectContaining({ eventType: 'job_resumed', fromStatus: 'paused' }),
  );
});

test('finishing ends the job', async () => {
  has('in_progress');
  await service.finish(dragan, 'tap', null);

  expect(updateJob).toHaveBeenCalledExactlyOnceWith({ ...current, data: { endedAt: now } });
  expect(updateReport).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'tap' },
    data: { status: 'finished' },
  });
});

test('the same estimate again changes nothing', async () => {
  has('paused', { estimateValue: 2, estimateUnit: 'hours' });
  await service.setEstimate(dragan, 'tap', { value: 2, unit: 'hours', comment: 'Same' });
  expect(updateJob).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();

  await service.setEstimate(dragan, 'tap', { value: 2, unit: 'days', comment: null });
  const estimate = { estimateValue: 2, estimateUnit: 'days' };
  expect(updateJob).toHaveBeenCalledExactlyOnceWith({ ...current, data: estimate });
  expect(record).toHaveBeenCalledExactlyOnceWith(tx, {
    reportId: 'tap',
    actorId: 'dragan',
    eventType: 'time_estimate_updated',
    ...estimate,
    comment: null,
  });
});

test('a refused step saves nothing', async () => {
  has('accepted', { janitorId: 'mira' });
  await expect(service.start(dragan, 'tap', null)).rejects.toThrow('REPORT_CHANGED');
  findReport.mockResolvedValue(null);
  await expect(service.finish(dragan, 'tap', null)).rejects.toThrow('NOT_FOUND');
  findUser.mockResolvedValue({ deactivatedAt: now });
  await expect(service.accept(dragan, 'tap', null)).rejects.toThrow('NOT_LOGGED_IN');

  expect(updateReport).not.toHaveBeenCalled();
  expect(updateJob).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

test('requested supplies stop the repair, and the supervisors are told', async () => {
  has('in_progress');
  const items = [{ name: 'Washer', quantity: 2, unit: null }];
  await service.requestSupplies(dragan, 'tap', { items, note: 'Blue' });

  expect(createRequest).toHaveBeenCalledExactlyOnceWith({
    data: {
      maintenanceReportId: 'tap',
      janitorId: 'dragan',
      note: 'Blue',
      createdAt: now,
      items: { create: items },
    },
  });
  expect(record).toHaveBeenCalledExactlyOnceWith(
    tx,
    expect.objectContaining({
      eventType: 'supply_requested',
      toStatus: 'waiting_for_supplies',
      supplyStatus: 'requested',
    }),
  );
  expect(save.mock.lastCall?.[1]).toMatchObject([{ type: 'supplies_requested' }]);
});

test('a job on a report that waits for supplies is not active after accepting', async () => {
  const supplyRequests = [{ status: 'ordered' }];
  findReport.mockResolvedValue({ ...tap, status: 'waiting', jobs: [], supplyRequests });
  await service.accept(dragan, 'tap', null);

  expect(updateReport).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'tap' },
    data: { status: 'waiting_for_supplies' },
  });
});
