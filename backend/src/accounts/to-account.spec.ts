import { expect, test } from 'vitest';
import { toAccount } from './to-account.js';

const user = {
  id: 'user',
  firstName: 'Ana',
  lastName: 'Ilić',
  email: 'ana@dorm.rs',
  role: 'porter' as const,
  preferredLocale: 'en' as const,
  passwordHash: 'hash',
  createdAt: new Date('2026-12-26T10:00:00Z'),
  updatedAt: new Date(),
  activatedAt: null,
  deactivatedAt: null,
  specializations: [],
  emailTokens: [],
  _count: { jobs: 0 },
  roomAssignments: [],
};
const now = new Date();
const unsent = [{ id: 'link' }];

test('the password hash is not in the answer', () => {
  expect(toAccount(user)).toEqual({
    id: 'user',
    firstName: 'Ana',
    lastName: 'Ilić',
    email: 'ana@dorm.rs',
    role: 'porter',
    preferredLocale: 'en',
    createdAt: '2026-12-26T10:00:00.000Z',
    status: 'not_activated',
    activated: false,
    emailNotSent: false,
    specializations: null,
    unfinishedJobs: null,
    room: null,
  });
});

test.each([
  ['not_activated', false, true, { emailTokens: unsent }],
  ['active', true, false, { activatedAt: now, emailTokens: unsent }],
  ['deactivated', true, false, { activatedAt: now, deactivatedAt: now }],
  ['deactivated', false, false, { deactivatedAt: now, emailTokens: unsent }],
])('status %s, activated: %s, email not sent: %s', (status, activated, emailNotSent, change) => {
  expect(toAccount({ ...user, ...change })).toMatchObject({ status, activated, emailNotSent });
});

test('a student has a room', () => {
  const room = { id: 'room', number: '204' };

  expect(toAccount({ ...user, role: 'student', roomAssignments: [{ room }] }).room).toEqual(room);
});

test('specializations of a janitor are always in the same order', () => {
  const specializations = [{ category: 'other' as const }, { category: 'plumbing' as const }];

  expect(toAccount({ ...user, role: 'janitor', specializations }).specializations).toEqual([
    'plumbing',
    'other',
  ]);
});

test('unfinished jobs are counted only for a janitor', () => {
  const _count = { jobs: 2 };

  expect(toAccount({ ...user, role: 'janitor', _count }).unfinishedJobs).toBe(2);
  expect(toAccount({ ...user, role: 'porter', _count }).unfinishedJobs).toBeNull();
});
