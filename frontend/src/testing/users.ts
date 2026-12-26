import type { Account, Me } from '@dormitory/shared';

export const testUser: Me = {
  id: '1',
  firstName: 'Ana',
  lastName: 'Ilić',
  email: 'ana@dorm.test',
  role: 'student',
  preferredLocale: 'sr',
};

export const testManager: Me = { ...testUser, id: '2', role: 'janitor_supervisor' };

export const testAdmin: Me = { ...testUser, id: '3', role: 'admin' };

export const testAccount: Account = {
  id: '10',
  firstName: 'Dragan',
  lastName: 'Domarić',
  email: 'dragan@dorm.test',
  role: 'janitor',
  preferredLocale: 'en',
  createdAt: '2026-12-26T10:00:00.000Z',
  status: 'active',
  activated: true,
  emailNotSent: false,
  specializations: ['plumbing', 'heating'],
};
