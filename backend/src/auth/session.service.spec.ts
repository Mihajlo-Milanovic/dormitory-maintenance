import type { Response } from 'express';
import { beforeEach, expect, test, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { hashToken } from './random-token.js';
import { SessionService } from './session.service.js';

const now = new Date('2026-12-26T12:00:00Z');
const ago = (milliseconds: number) => new Date(now.getTime() - milliseconds);
const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

const session = {
  findUnique: vi.fn(),
  findMany: vi.fn(),
  updateMany: vi.fn(),
  create: vi.fn(),
  deleteMany: vi.fn(),
};
const prisma = { session } as unknown as PrismaService;
const service = (APP_URL = 'https://dorm.example') =>
  new SessionService(prisma, { now: () => now }, { APP_URL });

beforeEach(() => vi.clearAllMocks());

test('saves only the hash of the token and deletes expired sessions', async () => {
  const token = await service().create(prisma, 'user');

  expect(session.create).toHaveBeenCalledWith({
    data: { userId: 'user', tokenHash: hashToken(token), lastUsedAt: now },
  });
  expect(session.deleteMany).toHaveBeenCalledWith({
    where: { userId: 'user', lastUsedAt: { lte: ago(WEEK) } },
  });
});

const user = { id: 'user', deactivatedAt: null };

test.each([
  ['just used', ago(0), false],
  ['used almost an hour ago', ago(HOUR - 1), false],
  ['used an hour ago', ago(HOUR), true],
  ['used almost 7 days ago', ago(WEEK - 1), true],
])('a session %s is accepted', async (_, lastUsedAt, renewed) => {
  session.findUnique.mockResolvedValue({ id: 'session', user, lastUsedAt });

  expect(await service().find('token')).toEqual({ user, renewed });
  expect(session.updateMany).toHaveBeenCalledTimes(renewed ? 1 : 0);
});

test.each([
  ['unknown', null],
  ['not used for 7 days', { user, lastUsedAt: ago(WEEK) }],
  ['of a deactivated user', { user: { ...user, deactivatedAt: now }, lastUsedAt: now }],
])('a session %s is refused', async (_, found) => {
  session.findUnique.mockResolvedValue(found);

  expect(await service().find('token')).toBeUndefined();
  expect(await service().peek('token')).toBeUndefined();
  expect(session.updateMany).not.toHaveBeenCalled();
});

test('peeking does not renew the session', async () => {
  session.findUnique.mockResolvedValue({
    id: 'session',
    userId: 'user',
    user,
    lastUsedAt: ago(HOUR),
  });

  expect(await service().peek('token')).toEqual({ id: 'session', userId: 'user' });
  expect(session.updateMany).not.toHaveBeenCalled();
});

test('finds which of several sessions have not ended', async () => {
  session.findMany.mockResolvedValue([{ id: 'b' }]);

  expect(await service().stillValid(['a', 'b'])).toEqual(new Set(['b']));
  expect(session.findMany).toHaveBeenCalledExactlyOnceWith({
    where: {
      id: { in: ['a', 'b'] },
      lastUsedAt: { gt: ago(WEEK) },
      user: { deactivatedAt: null },
    },
    select: { id: true },
  });
});

test('the cookie is Secure whenever the application uses https', () => {
  const cookie = vi.fn();
  const response = { cookie } as unknown as Response;

  service().sendCookie(response, 'token');
  service('http://localhost:4200').sendCookie(response, 'token');

  const common = { httpOnly: true, sameSite: 'lax', path: '/', maxAge: WEEK };
  expect(cookie).toHaveBeenNthCalledWith(1, 'session', 'token', { ...common, secure: true });
  expect(cookie).toHaveBeenNthCalledWith(2, 'session', 'token', { ...common, secure: false });
});
