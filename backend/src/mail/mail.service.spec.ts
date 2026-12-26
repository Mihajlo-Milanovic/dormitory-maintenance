import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { MailService, type OutgoingMail } from './mail.service.js';

const now = new Date('2026-12-26T12:00:00Z');
const direct = { sendMail: vi.fn(), close: vi.fn() };
const pooled = { sendMail: vi.fn(), close: vi.fn() };
const update = vi.fn();
const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();

const service = new MailService(
  direct,
  pooled,
  { emailToken: { update } } as unknown as PrismaService,
  { now: () => now },
  { MAIL_FROM: 'dormitory@localhost' },
);
const mail: OutgoingMail = {
  user: { id: 'user', preferredLocale: 'sr' },
  to: 'ana@dorm.rs',
  content: ({ activation }) =>
    activation({ firstName: 'Ana', url: 'https://dorm.example/activate#token=secret' }),
  linkId: 'link',
};

beforeEach(() => {
  vi.resetAllMocks();
  log.mockReturnValue();
});
afterEach(() => vi.useRealTimers());

test('sends an email in the language of the user and saves when it was sent', async () => {
  expect(await service.sendNow(mail)).toBe(true);

  expect(direct.sendMail).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      from: 'dormitory@localhost',
      to: { name: '', address: 'ana@dorm.rs' },
      subject: 'Aktivirajte nalog za studentski dom',
    }),
  );
  expect(update).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'link' },
    data: { sentAt: now },
  });
});

test('a failure is logged with the account, without the link', async () => {
  direct.sendMail.mockRejectedValue(new Error('refused'));

  expect(await service.sendNow(mail)).toBe(false);
  expect(update).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('account user'));
  expect(JSON.stringify(log.mock.calls)).not.toContain('secret');
});

test('waits at most 10 seconds', async () => {
  vi.useFakeTimers();
  direct.sendMail.mockReturnValue(new Promise(() => {}));

  const result = service.sendNow(mail);
  await vi.advanceTimersByTimeAsync(10_000);

  expect(await result).toBe(false);
});

test('an email in the background uses the other connection', async () => {
  service.sendInBackground(mail);
  service.sendInBackground(() => Promise.resolve(mail));
  service.sendInBackground(() => Promise.resolve(undefined));
  await service.finishBackground();

  expect(pooled.sendMail).toHaveBeenCalledTimes(2);
  expect(direct.sendMail).not.toHaveBeenCalled();
});

test('a failure in the background does not stop the server', async () => {
  pooled.sendMail.mockRejectedValue(new Error('refused'));
  service.sendInBackground(mail);
  service.sendInBackground(() => Promise.reject(new Error('no database')));
  await service.finishBackground();

  expect(log).toHaveBeenCalledTimes(2);
});

test('an email without a link saves nothing', async () => {
  const { user, to } = mail;
  const content: OutgoingMail['content'] = ({ emailChanged }) => emailChanged({ firstName: 'Ana' });

  expect(await service.sendNow({ user, to, content })).toBe(true);
  expect(update).not.toHaveBeenCalled();
});
