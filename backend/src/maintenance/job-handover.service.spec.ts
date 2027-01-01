import { beforeEach, expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import type {
  NewNotification,
  NotificationsService,
} from '../notifications/notifications.service.js';
import type { JobChanges } from './job-changes.js';
import { JobHandoverService } from './job-handover.service.js';

const day = (number: number) => new Date(Date.UTC(2027, 0, number));
const report = (id: string, category = 'plumbing') => ({
  id,
  title: id,
  category,
  status: 'paused',
  reporterId: 'ana',
});

interface Janitor {
  id: string;
  createdAt: Date;
  jobs: { createdAt: Date; endedAt: Date | null; maintenanceReport: { status: string } }[];
}
/** Each job is the day when it was given, and its status. */
const janitor = (id: string, created: number, ...jobs: [number, string][]): Janitor => ({
  id,
  createdAt: day(created),
  jobs: jobs.map(([given, status]) => ({
    createdAt: day(given),
    endedAt: status === 'finished' ? day(given + 1) : null,
    maintenanceReport: { status },
  })),
});

let janitors: Janitor[];
let reports: ReturnType<typeof report>[];
const given = vi.fn();
const returned = vi.fn();
const save = vi.fn<(tx: unknown, notices: NewNotification[]) => Promise<string[]>>();
const deliver = vi.fn();
const tx = {
  $queryRaw: vi.fn(),
  user: {
    findMany: ({ where }: { where: { role?: string } }) =>
      Promise.resolve(where.role === 'janitor' ? janitors : [{ id: 'someone' }]),
  },
  maintenanceReport: { findMany: () => Promise.resolve(reports) },
} as unknown as Prisma.TransactionClient;
const service = new JobHandoverService(
  {
    give: (_: unknown, _actor: string, row: { id: string }, janitorId: string) => {
      given(row.id, janitorId);
      janitors
        .find(({ id }) => id === janitorId)
        ?.jobs.push({
          createdAt: day(30),
          endedAt: null,
          maintenanceReport: { status: 'accepted' },
        });
      return Promise.resolve({ ...row, status: 'accepted' });
    },
    end: vi.fn(),
    changeStatus: (_: unknown, _actor: string, row: { id: string }, status: string) => {
      returned(row.id, status);
      return Promise.resolve({ ...row, status });
    },
  } as unknown as JobChanges,
  { save, deliver } as unknown as NotificationsService,
);
const handOver = () => service.handOver(tx, 'dragan', { id: 'nada' });

beforeEach(() => {
  vi.clearAllMocks();
  save.mockResolvedValue(['saved']);
  reports = [report('tap')];
});

test.each([
  [
    'the fewest unfinished jobs',
    [janitor('a', 1, [1, 'paused']), janitor('b', 2, [9, 'finished'])],
  ],
  ['the longest wait', [janitor('a', 1, [9, 'finished']), janitor('b', 2, [3, 'finished'])]],
  ['never had a job', [janitor('a', 1, [1, 'finished']), janitor('b', 2)]],
  ['the oldest account', [janitor('a', 5), janitor('b', 2)]],
  ['no active job', [janitor('a', 1, [1, 'in_progress']), janitor('b', 2, [9, 'paused'])]],
])('the job goes to the janitor with: %s', async (_, available) => {
  janitors = available;
  await handOver();

  expect(given).toHaveBeenCalledExactlyOnceWith('tap', 'b');
});

test('whoever gets a job is busy for the next one, which then waits', async () => {
  reports = [report('tap'), report('drain'), report('sink')];
  janitors = [janitor('a', 1), janitor('b', 2)];
  await handOver();

  expect(given.mock.calls).toEqual([
    ['tap', 'a'],
    ['drain', 'b'],
  ]);
  expect(returned).toHaveBeenCalledExactlyOnceWith('sink', 'waiting');
  const types = save.mock.lastCall?.[1].map(({ type }) => type);
  expect(types).toContain('report_returned');
});

test('notifications are sent only when the caller says so', async () => {
  janitors = [];
  const notify = await handOver();
  expect(save).toHaveBeenCalledOnce();
  expect(deliver).not.toHaveBeenCalled();

  await notify();
  expect(deliver).toHaveBeenCalledExactlyOnceWith(['saved']);
});
