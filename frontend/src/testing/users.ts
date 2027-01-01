import type { Account, Me, Room } from '@dormitory/shared';

const ROOM_ID = '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e';

export const testUser: Me = {
  id: '1',
  firstName: 'Ana',
  lastName: 'Ilić',
  email: 'ana@dorm.test',
  role: 'student',
  preferredLocale: 'sr',
};

export const testManager: Me = { ...testUser, id: '2', role: 'janitor_supervisor' };

export const testJanitor: Me = { ...testUser, id: '5', role: 'janitor' };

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
  unfinishedJobs: 0,
  room: null,
};

export const testStudent: Account = {
  ...testAccount,
  id: '11',
  role: 'student',
  specializations: null,
  unfinishedJobs: null,
  room: { id: ROOM_ID, number: '204' },
};

export const testDormManager: Me = { ...testUser, id: '4', role: 'dorm_manager' };

export const testRoom: Room = {
  id: ROOM_ID,
  number: '204',
  floor: 2,
  capacity: 3,
  active: true,
  occupied: 2,
};
