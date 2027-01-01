import { beforeEach, expect, test, vi } from 'vitest';
import type { User } from '../generated/prisma/client.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ReportHistory } from './report-history.js';
import { SupplyRequestsService } from './supply-requests.service.js';

const lock = vi.fn();
const find = vi.fn();
const read = vi.fn();
const update = vi.fn();
const record = vi.fn();
const save = vi.fn();
const deliver = vi.fn();
const client = {
  $queryRaw: lock,
  supplyRequest: { findUnique: find, findUniqueOrThrow: read, update },
  user: { findMany: vi.fn().mockResolvedValue([{ id: 'dragan' }]) },
};
const service = new SupplyRequestsService(
  {
    ...client,
    $transaction: (work: (tx: unknown) => unknown) => work(client),
  } as unknown as PrismaService,
  { record } as unknown as ReportHistory,
  { save, deliver } as unknown as NotificationsService,
);

const nada = { id: 'nada', role: 'janitor_supervisor' } as User;
const day = new Date('2027-01-05T00:00:00Z');
const is = (status: string, expectedAt: Date | null = null) =>
  read.mockResolvedValue({
    id: 'request',
    status,
    expectedAt,
    createdAt: day,
    items: [],
    maintenanceReportId: 'tap',
    maintenanceReport: {
      id: 'tap',
      title: 'Tap',
      status: 'waiting_for_supplies',
      jobs: [{ janitorId: 'dragan' }],
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  find.mockResolvedValue({ maintenanceReportId: 'tap' });
  save.mockResolvedValue(['saved']);
});

test('the state is read only after the report is locked', async () => {
  is('requested');
  await service.order(nada, 'request', '2027-01-05');

  const order = [find, lock, read, update, record, save, deliver].map(
    (step) => step.mock.invocationCallOrder[0] ?? 0,
  );
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(order[0]).toBeGreaterThan(0);
  expect(record).toHaveBeenCalledExactlyOnceWith(client, {
    reportId: 'tap',
    actorId: 'nada',
    eventType: 'supply_updated',
    supplyStatus: 'ordered',
    expectedAt: day,
  });
  expect(save).toHaveBeenCalledExactlyOnceWith(client, [
    {
      type: 'supplies_updated',
      payload: { reportId: 'tap', title: 'Tap', status: 'ordered', expectedAt: '2027-01-05' },
      recipients: ['dragan'],
    },
  ]);
});

test('the same day again changes nothing, but another one does', async () => {
  is('ordered', day);
  await service.order(nada, 'request', '2027-01-05');
  expect(update).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();

  await service.order(nada, 'request', '2027-01-06');
  expect(record).toHaveBeenCalledOnce();
});

test('only the steps that fit the status are possible', async () => {
  const steps = {
    order: () => service.order(nada, 'request', '2027-01-06'),
    deliver: () => service.deliver(nada, 'request'),
    reject: () => service.reject(nada, 'request', 'Too expensive'),
  };
  const possible: Record<string, string[]> = {};
  for (const status of ['requested', 'ordered', 'delivered', 'rejected']) {
    is(status);
    possible[status] = [];
    for (const [name, step] of Object.entries(steps)) {
      const result = await step().catch((error: Error) => error.message);
      if (result !== 'REPORT_CHANGED') {
        possible[status].push(name);
      }
    }
  }

  expect(possible).toEqual({
    requested: ['order', 'reject'],
    ordered: ['order', 'deliver', 'reject'],
    delivered: [],
    rejected: [],
  });
});

test('a request that does not exist is not found', async () => {
  find.mockResolvedValue(null);

  await expect(service.deliver(nada, 'request')).rejects.toThrow('NOT_FOUND');
  expect(lock).not.toHaveBeenCalled();
});
