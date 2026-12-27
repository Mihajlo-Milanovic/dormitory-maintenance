import { beforeEach, expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { EmailTokenService } from './email-token.service.js';
import { hashToken } from './random-token.js';

const now = new Date('2026-12-26T12:00:00Z');
const service = new EmailTokenService({ now: () => now }, { APP_URL: 'https://dorm.example' });

const create = vi.fn();
const createMany = vi.fn();
const updateMany = vi.fn();
const findUnique = vi.fn();
const findUniqueOrThrow = vi.fn();
const tx = {
  emailToken: { create, createMany, updateMany, findUnique, findUniqueOrThrow },
  user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'user' }) },
  $queryRaw: vi.fn(),
} as unknown as Prisma.TransactionClient;

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ id: 'link' });
});

test.each([
  ['activation', '/activate', '2026-12-29T12:00:00Z'],
  ['password_reset', '/new-password', '2026-12-26T13:00:00Z'],
  ['email_change', '/confirm-email', '2026-12-26T13:00:00Z'],
] as const)('a link for %s opens %s and is valid until %s', async (purpose, page, expires) => {
  const { url } = await service.create(tx, 'user', purpose);

  const [address, token] = url.split('#token=');
  expect(address).toBe(`https://dorm.example${page}`);
  expect(create).toHaveBeenCalledExactlyOnceWith({
    data: {
      userId: 'user',
      purpose,
      newEmail: null,
      tokenHash: hashToken(token ?? ''),
      expiresAt: new Date(expires),
    },
  });
  // 32 bytes. Only the hash is saved.
  expect(Buffer.from(token ?? '', 'base64url')).toHaveLength(32);
  expect(JSON.stringify(create.mock.calls)).not.toContain(token);
});

test('links for new accounts are saved together, each with its own token', async () => {
  const links = await service.createForNew(tx, ['ana', 'iva']);

  const data = (['ana', 'iva'] as const).map((userId, index) => ({
    id: links[index]?.id,
    userId,
    purpose: 'activation',
    newEmail: null,
    tokenHash: hashToken(links[index]?.url.split('#token=')[1] ?? ''),
    expiresAt: new Date('2026-12-29T12:00:00Z'),
  }));
  expect(createMany).toHaveBeenCalledExactlyOnceWith({ data });
  expect(new Set(data.map(({ tokenHash }) => tokenHash)).size).toBe(2);
});

test('a new link invalidates only the earlier ones of the same kind', async () => {
  await service.create(tx, 'user', 'activation');

  expect(updateMany).toHaveBeenCalledExactlyOnceWith({
    where: { userId: 'user', purpose: 'activation', usedAt: null },
    data: { usedAt: now },
  });
});

const valid = {
  purpose: 'activation',
  usedAt: null,
  expiresAt: new Date(now.getTime() + 1),
};

test('finds a link that can be used', async () => {
  findUnique.mockResolvedValue({ ...valid, userId: 'user' });
  findUniqueOrThrow.mockResolvedValue(valid);

  expect(await service.find(tx, 'token', 'activation')).toEqual({
    link: valid,
    user: { id: 'user' },
  });
});

test.each([
  ['expired', { ...valid, expiresAt: now }],
  ['of another kind', { ...valid, purpose: 'password_reset' }],
  ['used while waiting for the lock', { ...valid, usedAt: now }],
])('refuses a link that is %s', async (_, link) => {
  findUnique.mockResolvedValue({ ...valid, userId: 'user' });
  findUniqueOrThrow.mockResolvedValue(link);

  await expect(service.find(tx, 'token', 'activation')).rejects.toThrow('LINK_INVALID');
});

test('refuses an unknown link', async () => {
  findUnique.mockResolvedValue(null);

  await expect(service.find(tx, 'token', 'activation')).rejects.toThrow('LINK_INVALID');
});
