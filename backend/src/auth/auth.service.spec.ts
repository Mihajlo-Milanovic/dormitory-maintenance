import { beforeEach, expect, test, vi } from 'vitest';
import type { User } from '../generated/prisma/client.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AttemptLimiter } from './attempt-limiter.js';
import { AuthService } from './auth.service.js';
import type { EmailTokenService } from './email-token.service.js';
import type { PasswordService } from './password.service.js';
import type { SessionService } from './session.service.js';

const active = {
  id: 'user',
  email: 'ana@dorm.rs',
  passwordHash: 'hash',
  activatedAt: new Date(),
  deactivatedAt: null,
} as User;

const findUnique = vi.fn();
const afterLock = vi.fn();
const check = vi.fn();
const succeeded = vi.fn();
const createSession = vi.fn();

const tx = { $queryRaw: vi.fn(), user: { findUniqueOrThrow: afterLock } };
const service = new AuthService(
  {
    user: { findUnique },
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  } as unknown as PrismaService,
  { now: () => new Date() },
  { countLogin: () => ({ succeeded }) } as unknown as AttemptLimiter,
  { check } as unknown as PasswordService,
  {} as EmailTokenService,
  { create: createSession } as unknown as SessionService,
  {} as MailService,
);
const login = () => service.login({ email: 'ana@dorm.rs', password: 'x' }, '10.0.0.1');

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue(active);
  afterLock.mockResolvedValue(active);
  check.mockResolvedValue(true);
  createSession.mockResolvedValue('token');
});

test('a successful login creates a session and clears the failures', async () => {
  expect(await login()).toEqual({ user: active, token: 'token' });
  expect(succeeded).toHaveBeenCalledOnce();
});

// These changes happen at a moment that is hard to hit from outside.
test.each([
  ['the password was changed', { passwordHash: 'other' }, 'INVALID_CREDENTIALS'],
  ['the email was changed', { email: 'new@dorm.rs' }, 'INVALID_CREDENTIALS'],
  ['the account was deactivated', { deactivatedAt: new Date() }, 'ACCOUNT_DEACTIVATED'],
])('login fails if %s while the password was being checked', async (_, change, code) => {
  afterLock.mockResolvedValue({ ...active, ...change });

  await expect(login()).rejects.toThrow(code);
  expect(createSession).not.toHaveBeenCalled();
  expect(succeeded).not.toHaveBeenCalled();
});

test('an unknown email takes the same path as a wrong password', async () => {
  findUnique.mockResolvedValue(null);
  check.mockResolvedValue(false);

  await expect(login()).rejects.toThrow('INVALID_CREDENTIALS');
  expect(check).toHaveBeenCalledExactlyOnceWith(undefined, 'x');
});
