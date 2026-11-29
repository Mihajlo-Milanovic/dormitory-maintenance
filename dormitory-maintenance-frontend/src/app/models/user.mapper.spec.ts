import { describe, expect, it } from 'vitest';
import { ApiUser } from '@models/api-user.model';
import { mapApiUser, toCreateUserPayload, toUpdateUserPayload } from '@models/user.mapper';

const raw: ApiUser = {
  id: 'u1',
  email: 'janitor@dorm.edu',
  name: 'Janitor',
  role: 'janitor',
  roomNumber: '101',
  active: false,
  specializations: [{ category: 'plumbing' }, { category: 'electrical' }],
  createdAt: '2026-11-28T00:00:00Z',
};

describe('user mapping', () => {
  it('maps active and all specializations to frontend fields', () => {
    expect(mapApiUser(raw)).toEqual({
      id: 'u1',
      email: 'janitor@dorm.edu',
      name: 'Janitor',
      role: 'janitor',
      specializations: ['plumbing', 'electrical'],
      // Legacy field for the users table, which still renders a single value.
      specialization: 'plumbing',
      isActive: false,
      activatedAt: null,
      createdAt: '2026-11-28T00:00:00Z',
    });
    expect(mapApiUser({ ...raw, active: true, specializations: null })).toMatchObject({
      isActive: true,
      specializations: [],
      specialization: undefined,
    });
  });

  it('keeps all specializations in creation payloads', () => {
    expect(
      toCreateUserPayload({
        name: 'Janitor',
        email: 'janitor@dorm.edu',
        role: 'janitor',
        specializations: ['plumbing', 'electrical'],
      }),
    ).toEqual({
      name: 'Janitor',
      email: 'janitor@dorm.edu',
      role: 'janitor',
      specializations: ['plumbing', 'electrical'],
    });
    expect(
      toCreateUserPayload({
        name: 'Janitor',
        role: 'janitor',
        specialization: 'plumbing',
        isActive: true,
        activatedAt: null,
      }),
    ).toEqual({
      name: 'Janitor',
      role: 'janitor',
      specializations: ['plumbing'],
    });
    expect(toCreateUserPayload({ name: 'Student', role: 'student' })).toEqual({
      name: 'Student',
      role: 'student',
    });
  });

  it('keeps all specializations and converts isActive in update payloads', () => {
    expect(
      toUpdateUserPayload({
        isActive: true,
        specializations: ['plumbing', 'electrical'],
      }),
    ).toEqual({
      active: true,
      specializations: ['plumbing', 'electrical'],
    });
    expect(toUpdateUserPayload({ isActive: true, specialization: 'plumbing' })).toEqual({
      active: true,
      specializations: ['plumbing'],
    });
    expect(toUpdateUserPayload({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });
});
