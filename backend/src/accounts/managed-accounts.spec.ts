import { ROLES } from '@dormitory/shared';
import { expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { lockManaged, managedBy } from './managed-accounts.js';

test.each([
  ['admin', ['admin', 'dorm_manager', 'janitor_supervisor', 'porter']],
  ['janitor_supervisor', ['janitor']],
  ['dorm_manager', ['student']],
] as const)('%s manages only %j', (role, managed) => {
  expect(managedBy({ role })).toEqual({ role: { in: managed } });
});

test('the filter of all other roles finds nothing', () => {
  const others = ROLES.filter((role) => ['student', 'janitor', 'porter'].includes(role));

  for (const role of others) {
    expect(managedBy({ role })).toEqual({ role: { in: [] } });
  }
});

test('an account of another group is not even locked', async () => {
  const findFirst = vi.fn().mockResolvedValue(null);
  const $queryRaw = vi.fn();
  const tx = { user: { findFirst }, $queryRaw } as unknown as Prisma.TransactionClient;

  await expect(lockManaged(tx, { role: 'dorm_manager' }, 'x')).rejects.toThrow('NOT_FOUND');
  expect($queryRaw).not.toHaveBeenCalled();
});
