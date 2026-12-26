import { expect, test } from 'vitest';
import { MANAGED_ROLES, ROLES } from './roles.js';

test('every role is managed by exactly one role', () => {
  const managed = Object.values(MANAGED_ROLES).flat();

  expect([...managed].sort()).toEqual([...ROLES].sort());
});

test('students, janitors and porters manage nobody', () => {
  expect(MANAGED_ROLES.student).toEqual([]);
  expect(MANAGED_ROLES.janitor).toEqual([]);
  expect(MANAGED_ROLES.porter).toEqual([]);
});
