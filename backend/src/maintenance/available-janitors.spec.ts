import { expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { availableFor } from './available-janitors.js';

const findMany = vi.fn();
const client = { user: { findMany } } as unknown as Prisma.TransactionClient;
const day = (number: number) => new Date(Date.UTC(2027, 0, number));
const job = (status: string, created: number, ended?: number) => ({
  createdAt: day(created),
  endedAt: ended ? day(ended) : null,
  maintenanceReport: { status },
});

test('only an activated janitor with the specialization is available', async () => {
  findMany.mockResolvedValue([]);
  await availableFor(client, 'heating');

  expect(findMany).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      where: {
        role: 'janitor',
        activatedAt: { not: null },
        deactivatedAt: null,
        specializations: { some: { category: 'heating' } },
      },
    }),
  );
});

test.each([
  ['never had a job', [], { unfinishedJobs: 0, hasActiveJob: false, lastGivenAt: null }],
  [
    'has an active job',
    [job('paused', 3), job('in_progress', 1)],
    { unfinishedJobs: 2, hasActiveJob: true, lastGivenAt: day(3) },
  ],
  [
    'has only waiting jobs',
    [job('paused', 1), job('waiting_for_supplies', 2)],
    { unfinishedJobs: 2, hasActiveJob: false, lastGivenAt: day(2) },
  ],
  [
    // Someone else is working on the report now.
    'lost a job',
    [job('in_progress', 4, 5), job('finished', 1, 2)],
    { unfinishedJobs: 0, hasActiveJob: false, lastGivenAt: day(4) },
  ],
])('a janitor who %s', async (_, jobs, expected) => {
  findMany.mockResolvedValue([{ id: 'mira', jobs }]);

  expect(await availableFor(client, 'heating')).toMatchObject([expected]);
});
