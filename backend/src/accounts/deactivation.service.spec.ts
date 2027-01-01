import { Logger } from '@nestjs/common';
import { beforeEach, expect, test, vi } from 'vitest';
import type { EmailTokenService } from '../auth/email-token.service.js';
import type { SessionService } from '../auth/session.service.js';
import { Clock } from '../common/clock.js';
import type { User } from '../generated/prisma/client.js';
import type { JobHandoverService } from '../maintenance/job-handover.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RoomAssignmentsService } from '../rooms/room-assignments.service.js';
import type { AccountsService } from './accounts.service.js';
import { DeactivationService } from './deactivation.service.js';

const admin = { id: 'caller', role: 'admin' } as User;
const target = { id: 'user', role: 'porter', activatedAt: new Date(), deactivatedAt: null };

const log = vi.spyOn(Logger.prototype, 'log').mockReturnValue();
const findUniqueOrThrow = vi.fn();
const update = vi.fn();
const invalidateAll = vi.fn();
const createLink = vi.fn();
const endAll = vi.fn();
const sendLink = vi.fn();
const assign = vi.fn();
const close = vi.fn();
const lockJanitors = vi.fn();
const handOver = vi.fn();
const notify = vi.fn();

const tx = {
  $queryRaw: vi.fn(),
  user: { findFirst: vi.fn().mockResolvedValue(target), findUniqueOrThrow, update },
};
const service = new DeactivationService(
  { $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaService,
  new Clock(),
  { invalidateAll, create: createLink } as unknown as EmailTokenService,
  { endAll } as unknown as SessionService,
  { assign, close } as unknown as RoomAssignmentsService,
  { lockJanitors, handOver } as unknown as JobHandoverService,
  { get: vi.fn(), sendLink } as unknown as AccountsService,
);

function saved(change: object, caller: object = { deactivatedAt: null }): void {
  findUniqueOrThrow.mockImplementation(({ where }: { where: { id: string } }) =>
    Promise.resolve(where.id === admin.id ? caller : { ...target, ...change }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  saved({});
  update.mockResolvedValue(target);
  handOver.mockResolvedValue(notify);
});

test('deactivating ends links and sessions and is logged with both ids', async () => {
  await service.deactivate(admin, 'user');

  expect(update).toHaveBeenCalledOnce();
  expect(invalidateAll).toHaveBeenCalledExactlyOnceWith(tx, 'user');
  expect(endAll).toHaveBeenCalledExactlyOnceWith(tx, 'user');
  expect(close).toHaveBeenCalledExactlyOnceWith(tx, 'user');
  expect(log).toHaveBeenCalledExactlyOnceWith('Account user was deactivated by caller.');
});

test('jobs are handed over after the janitor is saved as deactivated', async () => {
  const supervisor = { id: 'caller', role: 'janitor_supervisor' } as User;
  await service.deactivate(supervisor, 'user');

  expect(handOver).toHaveBeenCalledExactlyOnceWith(tx, 'user', supervisor);
  const order = [lockJanitors, findUniqueOrThrow, update, handOver, notify].map(
    (step) => step.mock.invocationCallOrder[0] ?? 0,
  );
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(order[0]).toBeGreaterThan(0);
});

test('repeating it changes and logs nothing', async () => {
  saved({ deactivatedAt: new Date() });
  await service.deactivate(admin, 'user');

  expect(update).not.toHaveBeenCalled();
  expect(handOver).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});

test('an administrator who was deactivated while waiting cannot continue', async () => {
  saved({}, { deactivatedAt: new Date() });

  await expect(service.deactivate(admin, 'user')).rejects.toThrow('NOT_LOGGED_IN');
  expect(update).not.toHaveBeenCalled();
});

test('only an account that was never activated gets a link when reactivated', async () => {
  saved({ deactivatedAt: new Date() });
  await service.reactivate(admin, 'user');
  expect(createLink).not.toHaveBeenCalled();

  update.mockResolvedValue({ ...target, activatedAt: null });
  await service.reactivate(admin, 'user');
  expect(createLink).toHaveBeenCalledExactlyOnceWith(tx, 'user', 'activation');
  expect(log).toHaveBeenLastCalledWith('Account user was reactivated by caller.');
});

test('a student needs a room when reactivated, and others cannot have one', async () => {
  await expect(service.reactivate(admin, 'user', 'room')).rejects.toMatchObject({
    body: { details: [{ field: 'roomId', code: 'INVALID_VALUE' }] },
  });

  saved({ role: 'student', deactivatedAt: new Date() });
  await expect(service.reactivate(admin, 'user')).rejects.toMatchObject({
    body: { details: [{ field: 'roomId', code: 'REQUIRED' }] },
  });
  expect(update).not.toHaveBeenCalled();

  await service.reactivate(admin, 'user', 'room');
  expect(assign).toHaveBeenCalledExactlyOnceWith(tx, 'user', 'room');
});

test('reactivating an active account changes nothing', async () => {
  await service.reactivate(admin, 'user');

  expect(update).not.toHaveBeenCalled();
  expect(sendLink).toHaveBeenCalledExactlyOnceWith(
    admin,
    expect.objectContaining({ id: 'user' }),
    undefined,
  );
});
