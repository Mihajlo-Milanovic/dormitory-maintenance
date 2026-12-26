import { beforeEach, describe, expect, test, vi } from 'vitest';
import { AppError } from '../common/app-error.js';
import type { User } from '../generated/prisma/client.js';
import type { MailService } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AttemptLimiter } from './attempt-limiter.js';
import { EmailChangeService } from './email-change.service.js';
import type { EmailTokenService } from './email-token.service.js';
import type { PasswordService } from './password.service.js';
import type { SessionService } from './session.service.js';

const caller = {
  id: 'user',
  email: 'old@dorm.rs',
  passwordHash: 'hash',
  deactivatedAt: null,
} as User;

const afterLock = vi.fn();
const countEmailChange = vi.fn();
const countLogin = vi.fn();
const check = vi.fn();
const createLink = vi.fn();
const findLink = vi.fn();
const sendNow = vi.fn();

const tx = {
  $queryRaw: vi.fn(),
  user: { findUniqueOrThrow: afterLock, findUnique: vi.fn().mockResolvedValue(null) },
};
const service = new EmailChangeService(
  {
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  } as unknown as PrismaService,
  { countEmailChange, countLogin } as unknown as AttemptLimiter,
  { check } as unknown as PasswordService,
  { create: createLink, find: findLink } as unknown as EmailTokenService,
  {} as SessionService,
  { sendNow } as unknown as MailService,
);

beforeEach(() => {
  vi.clearAllMocks();
  afterLock.mockResolvedValue(caller);
  createLink.mockResolvedValue({ id: 'link', url: 'https://dorm.example' });
  sendNow.mockResolvedValue(true);
});

describe('requesting a change', () => {
  test('sends the link only to the new address', async () => {
    expect(await service.request(caller, 'new@dorm.rs')).toBe(true);

    expect(createLink).toHaveBeenCalledExactlyOnceWith(tx, 'user', 'email_change', 'new@dorm.rs');
    expect(sendNow).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: 'new@dorm.rs', linkId: 'link' }),
    );
  });

  // These changes happen at a moment that is hard to hit from outside.
  test.each([
    ['the password was reset', { passwordHash: 'other' }],
    ['the email was changed', { email: 'other@dorm.rs' }],
    ['the account was deactivated', { deactivatedAt: new Date() }],
  ])('is refused if %s in the meantime, because the session has ended', async (_, change) => {
    afterLock.mockResolvedValue({ ...caller, ...change });

    await expect(service.request(caller, 'new@dorm.rs')).rejects.toThrow('NOT_LOGGED_IN');
    expect(createLink).not.toHaveBeenCalled();
  });
});

describe('confirming a change', () => {
  const confirm = () => service.confirm({ token: 'token', password: 'x' }, '10.0.0.1');

  test('an invalid link is not counted as a failed login', async () => {
    findLink.mockRejectedValue(new AppError('LINK_INVALID'));

    await expect(confirm()).rejects.toThrow('LINK_INVALID');
    expect(countLogin).not.toHaveBeenCalled();
  });

  test('the limits are checked before the password, with the current email', async () => {
    findLink.mockResolvedValue({ link: { newEmail: 'new@dorm.rs' }, user: caller });
    countLogin.mockImplementation(() => {
      throw new AppError('TOO_MANY_ATTEMPTS', { retryAfterSeconds: 5 });
    });

    await expect(confirm()).rejects.toThrow('TOO_MANY_ATTEMPTS');
    expect(countLogin).toHaveBeenCalledExactlyOnceWith('old@dorm.rs', '10.0.0.1');
    expect(check).not.toHaveBeenCalled();
  });
});
