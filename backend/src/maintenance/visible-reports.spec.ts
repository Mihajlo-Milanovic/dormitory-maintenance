import { ROLES } from '@dormitory/shared';
import { expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { specializationsOf, visibleTo, waitingFor } from './visible-reports.js';

const findMany = vi.fn().mockResolvedValue([{ category: 'plumbing' }, { category: 'heating' }]);
const client = { janitorSpecialization: { findMany } } as unknown as Prisma.TransactionClient;
const waiting = { status: 'waiting', category: { in: ['plumbing', 'heating'] } };

test('the supervisor sees all reports', async () => {
  expect(await visibleTo(client, { id: 'nada', role: 'janitor_supervisor' })).toEqual({});
});

test('a janitor also sees waiting reports they can take and all their jobs', async () => {
  const janitor = { id: 'dragan', role: 'janitor' } as const;

  expect(await visibleTo(client, janitor)).toEqual({
    OR: [{ reporterId: 'dragan' }, waiting, { jobs: { some: { janitorId: 'dragan' } } }],
  });
  expect(await waitingFor(client, janitor)).toEqual(waiting);
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { janitorId: 'dragan' } }),
  );
});

test.each(ROLES.filter((role) => !role.startsWith('janitor')))(
  '%s sees only their own reports',
  async (role) => {
    expect(await visibleTo(client, { id: 'ana', role })).toEqual({ reporterId: 'ana' });
  },
);

test('only a janitor has specializations', async () => {
  expect(await specializationsOf(client, { id: 'dragan', role: 'janitor' })).toEqual([
    'plumbing',
    'heating',
  ]);
  expect(await specializationsOf(client, { id: 'nada', role: 'janitor_supervisor' })).toEqual([]);
});
