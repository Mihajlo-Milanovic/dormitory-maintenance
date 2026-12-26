import { expect, test, vi } from 'vitest';
import type { EmailTokenService } from '../auth/email-token.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { RoomAssignmentsService } from '../rooms/room-assignments.service.js';
import { AccountCreator } from './account-creator.js';

const link = { id: 'link', url: 'https://dorm.example/activate#token=x' };
const createLink = vi.fn().mockResolvedValue(link);
const createUser = vi.fn();
const tx = { user: { create: createUser } } as unknown as Prisma.TransactionClient;
const lockFree = vi.fn();
const assign = vi.fn();
const creator = new AccountCreator(
  { create: createLink } as unknown as EmailTokenService,
  { lockFree, assign } as unknown as RoomAssignmentsService,
);
const account = {
  firstName: 'Ana',
  lastName: 'Ilić',
  email: 'ana@dorm.rs',
  role: 'porter',
} as const;

test('saves the account and its activation link in the same transaction', async () => {
  createUser.mockResolvedValue({ id: 'user' });

  expect(await creator.create(tx, account)).toEqual({ user: { id: 'user' }, link });
  expect(createLink).toHaveBeenCalledExactlyOnceWith(tx, 'user', 'activation');
});

test('saves the specializations of a janitor with the account', async () => {
  createUser.mockResolvedValue({ id: 'user' });
  await creator.create(tx, { ...account, role: 'janitor', specializations: ['heating', 'other'] });

  expect(createUser).toHaveBeenLastCalledWith({
    data: {
      ...account,
      role: 'janitor',
      specializations: { create: [{ category: 'heating' }, { category: 'other' }] },
    },
  });
});

test('locks the room of a student before saving the account', async () => {
  createUser.mockResolvedValue({ id: 'user' });
  await creator.create(tx, { ...account, role: 'student', roomId: 'room' });

  expect(lockFree).toHaveBeenCalledExactlyOnceWith(tx, 'room');
  expect(assign).toHaveBeenCalledExactlyOnceWith(tx, 'user', 'room');
  const [locked, saved, assigned] = [lockFree, createUser, assign].map(
    (mock) => mock.mock.invocationCallOrder.at(-1) ?? 0,
  );
  expect(locked).toBeLessThan(saved ?? 0);
  expect(saved).toBeLessThan(assigned ?? 0);
});

test('an email that is already used has its own code', async () => {
  createUser.mockRejectedValue(
    new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '7' }),
  );

  await expect(creator.create(tx, account)).rejects.toThrow('EMAIL_IN_USE');
});

test('other errors are not changed', async () => {
  createUser.mockRejectedValue(new Error('connection lost'));

  await expect(creator.create(tx, account)).rejects.toThrow('connection lost');
});
