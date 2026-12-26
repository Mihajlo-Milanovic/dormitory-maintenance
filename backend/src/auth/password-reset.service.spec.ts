import { beforeEach, expect, test, vi } from 'vitest';
import type { MailService, OutgoingMail } from '../mail/mail.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AttemptLimiter } from './attempt-limiter.js';
import type { EmailTokenService } from './email-token.service.js';
import { PasswordResetService } from './password-reset.service.js';
import type { PasswordService } from './password.service.js';
import type { SessionService } from './session.service.js';

const EMAIL = 'ana@dorm.rs';
const active = { id: 'user', email: EMAIL, activatedAt: new Date(), deactivatedAt: null };

const findUnique = vi.fn();
const afterLock = vi.fn();
const countLink = vi.fn();
const createLink = vi.fn();
const sendInBackground = vi.fn<(prepare: () => Promise<OutgoingMail | undefined>) => void>();

const tx = { $queryRaw: vi.fn(), user: { findUniqueOrThrow: afterLock } };
const service = new PasswordResetService(
  {
    user: { findUnique },
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  } as unknown as PrismaService,
  { countLink } as unknown as AttemptLimiter,
  {} as PasswordService,
  { create: createLink } as unknown as EmailTokenService,
  {} as SessionService,
  { sendInBackground } as unknown as MailService,
);

beforeEach(() => {
  vi.clearAllMocks();
  countLink.mockReturnValue(true);
  findUnique.mockResolvedValue(active);
  afterLock.mockResolvedValue(active);
  createLink.mockResolvedValue({ id: 'link', url: 'https://dorm.example' });
});

const prepared = () => sendInBackground.mock.calls[0]?.[0]();

test('looks for the account only after the request is answered', async () => {
  service.request(EMAIL, '10.0.0.1');

  expect(findUnique).not.toHaveBeenCalled();
  expect(await prepared()).toMatchObject({ to: EMAIL, linkId: 'link' });
});

test('does nothing when the email has had enough links', () => {
  countLink.mockReturnValue(false);
  service.request(EMAIL, '10.0.0.1');

  expect(sendInBackground).not.toHaveBeenCalled();
});

// These changes happen at a moment that is hard to hit from outside.
test.each([
  ['deactivated', { deactivatedAt: new Date() }],
  ['given another email', { email: 'new@dorm.rs' }],
])('sends nothing if the account is %s in the meantime', async (_, change) => {
  afterLock.mockResolvedValue({ ...active, ...change });
  service.request(EMAIL, '10.0.0.1');

  expect(await prepared()).toBeUndefined();
  expect(createLink).not.toHaveBeenCalled();
});
