import { Logger } from '@nestjs/common';
import { beforeEach, expect, test, vi } from 'vitest';
import type { EmailTokenService } from '../auth/email-token.service.js';
import type { User } from '../generated/prisma/client.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RoomAssignmentsService } from '../rooms/room-assignments.service.js';
import type { AccountCreator } from './account-creator.js';
import { AccountsService } from './accounts.service.js';

const caller = { id: 'caller', role: 'admin' } as User;
const saved = {
  id: 'user',
  firstName: 'Ana',
  email: 'old@dorm.rs',
  role: 'porter',
  activatedAt: null,
  deactivatedAt: null,
  createdAt: new Date(),
  specializations: [],
  emailTokens: [],
  _count: { jobs: 0 },
  roomAssignments: [],
};
const link = { id: 'link', url: 'https://dorm.example/activate#token=secret' };

const log = vi.spyOn(Logger.prototype, 'log').mockReturnValue();
const afterLock = vi.fn();
const update = vi.fn();
const invalidateAll = vi.fn();
const createLink = vi.fn();
const sendNow = vi.fn();
const create = vi.fn();
const move = vi.fn();

const user = {
  findFirst: vi.fn().mockResolvedValue(saved),
  findUniqueOrThrow: afterLock,
  update,
};
const tx = { $queryRaw: vi.fn(), user };
const service = new AccountsService(
  {
    user,
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  } as unknown as PrismaService,
  { create } as unknown as AccountCreator,
  { invalidateAll, create: createLink } as unknown as EmailTokenService,
  { move } as unknown as RoomAssignmentsService,
  { sendNow } as unknown as MailService,
);

beforeEach(() => {
  vi.clearAllMocks();
  afterLock.mockResolvedValue(saved);
  update.mockImplementation(({ data }: { data: object }) => Promise.resolve({ ...saved, ...data }));
  createLink.mockResolvedValue(link);
  sendNow.mockResolvedValue(true);
  create.mockResolvedValue({ user: saved, link });
});

const logged = () => log.mock.calls.map(([message]) => message as string);

test('creating is logged with both ids, but never with the link', async () => {
  const data = { role: 'porter', firstName: 'Ana', lastName: 'Ilić', email: 'a@dorm.rs' } as const;

  expect(await service.create(caller, data)).toMatchObject({ emailSent: true });
  expect(logged()).toEqual(['Account user was created by caller.']);
});

test('roles outside the group are refused before anything is saved', async () => {
  const person = { firstName: 'Ana', lastName: 'Ilić', email: 'a@dorm.rs' };
  const manager = { id: 'manager', role: 'dorm_manager' } as User;

  await expect(service.create(manager, { ...person, role: 'porter' })).rejects.toThrow('FORBIDDEN');
  expect(create).not.toHaveBeenCalled();
});

test('only students can be moved', async () => {
  await expect(service.move(caller, 'user', 'room')).rejects.toThrow('NOT_FOUND');
  expect(move).not.toHaveBeenCalled();
});

test('correcting an email replaces all links and is logged', async () => {
  const result = await service.update(caller, 'user', { email: 'new@dorm.rs' });

  expect(result.emailSent).toBe(true);
  expect(invalidateAll).toHaveBeenCalledExactlyOnceWith(tx, 'user');
  expect(sendNow).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: 'new@dorm.rs' }));
  expect(logged()).toEqual(['The email of account user was corrected by caller.']);
});

test('the same email counts as not sent, also for an activated account', async () => {
  afterLock.mockResolvedValue({ ...saved, activatedAt: new Date() });
  const result = await service.update(caller, 'user', { firstName: 'Iva', email: 'old@dorm.rs' });

  expect(result.emailSent).toBeNull();
  expect(update).toHaveBeenCalledOnce();
  expect(invalidateAll).not.toHaveBeenCalled();
  expect(sendNow).not.toHaveBeenCalled();
  expect(logged()).toEqual([]);
});

test('an email cannot be corrected after the owner has activated the account', async () => {
  afterLock.mockResolvedValue({ ...saved, activatedAt: new Date() });

  await expect(service.update(caller, 'user', { email: 'new@dorm.rs' })).rejects.toThrow(
    'ACCOUNT_ALREADY_ACTIVATED',
  );
  expect(update).not.toHaveBeenCalled();
});
