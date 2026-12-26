import { describe, expect, test } from 'vitest';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createUser, logIn, PASSWORD } from './support/accounts.js';
import { useTestApp } from './support/app.js';

const app = useTestApp();
const OLD = 'old@dorm.test';
const NEW = 'new@dorm.test';

async function answer(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  return { status: response.status, ...(text ? (JSON.parse(text) as object) : {}) };
}

/** Creates an account and logs in. Returns the cookie. */
async function start(): Promise<string> {
  await createUser(app(), { email: OLD });
  return logIn(app(), OLD);
}

const requestChange = async (Cookie: string, newEmail = NEW) =>
  answer(await app().post('/me/email-change', { newEmail }, { Cookie }));

const confirm = async (token = app().mail.newestToken(NEW), password = PASSWORD) =>
  answer(await app().post('/auth/email-change/confirm', { token, password }));

const loginStatus = async (email: string) =>
  (await app().post('/auth/login', { email, password: PASSWORD })).status;

describe('changing the language', () => {
  test('saves it on the account', async () => {
    const Cookie = await start();

    const response = await app().patch('/me', { preferredLocale: 'sr' }, { Cookie });

    expect(await answer(response)).toMatchObject({
      status: 200,
      email: OLD,
      preferredLocale: 'sr',
    });
    const read = await app().request('/me', { headers: { Cookie } });
    expect(await answer(read)).toMatchObject({ preferredLocale: 'sr' });
  });

  test('cannot change anything else', async () => {
    const Cookie = await start();
    const body = { preferredLocale: 'sr', role: 'admin', email: NEW, passwordHash: null };
    await app().patch('/me', body, { Cookie });

    const [user] = await app().nest.get(PrismaService).user.findMany();

    expect(user).toMatchObject({ preferredLocale: 'sr', role: 'student', email: OLD });
    expect(user?.passwordHash).not.toBeNull();
  });

  test('refuses unknown languages, visitors and other websites', async () => {
    const Cookie = await start();
    const body = { preferredLocale: 'sr' };

    expect(
      await answer(await app().patch('/me', { preferredLocale: 'de' }, { Cookie })),
    ).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect((await app().patch('/me', body)).status).toBe(401);
    expect(
      await answer(await app().patch('/me', body, { Cookie, Origin: 'https://other.example' })),
    ).toMatchObject({ code: 'INVALID_ORIGIN' });
  });
});

describe('requesting an email change', () => {
  test('sends a link to the new address and changes nothing yet', async () => {
    const Cookie = await start();

    expect(await requestChange(Cookie, ' NEW@dorm.test')).toEqual({ status: 200, emailSent: true });

    expect(app().mail.to(OLD)).toEqual([]);
    expect(app().mail.to(NEW)[0]?.text).toContain('http://localhost:4200/confirm-email#token=');
    expect(await loginStatus(OLD)).toBe(200);
    expect(await loginStatus(NEW)).toBe(401);
  });

  test('says when the email could not be sent', async () => {
    const Cookie = await start();
    app().mail.failing = true;

    expect(await requestChange(Cookie)).toEqual({ status: 200, emailSent: false });
  });

  test('refuses an address that is already used, also the current one', async () => {
    const Cookie = await start();
    await createUser(app(), { email: 'taken@dorm.test' });

    for (const email of ['taken@dorm.test', OLD]) {
      expect(await requestChange(Cookie, email)).toEqual({ status: 409, code: 'EMAIL_IN_USE' });
      expect(app().mail.to(email)).toEqual([]);
    }
  });

  test('is limited to 3 in an hour, including refused ones', async () => {
    const Cookie = await start();
    await requestChange(Cookie, OLD);
    await requestChange(Cookie);
    await requestChange(Cookie);

    expect(await requestChange(Cookie)).toMatchObject({ status: 429, code: 'TOO_MANY_ATTEMPTS' });
    app().clock.advance({ minutes: 60 });
    expect(await requestChange(Cookie)).toMatchObject({ status: 200 });
  });

  test('is only for logged-in users', async () => {
    expect((await app().post('/me/email-change', { newEmail: NEW })).status).toBe(401);
  });
});

describe('confirming an email change', () => {
  test('works in a browser that is not logged in, and ends everything else', async () => {
    const cookies = [await start(), await logIn(app(), OLD)];
    await requestChange(cookies[0] ?? '');
    await app().post('/auth/password-reset/request', { email: OLD });
    await app().nest.get(MailService).finishBackground();
    const resetToken = app().mail.newestToken(OLD);

    expect(await confirm()).toEqual({ status: 204 });

    expect(await loginStatus(NEW)).toBe(200);
    expect(await loginStatus(OLD)).toBe(401);
    for (const Cookie of cookies) {
      expect((await app().request('/me', { headers: { Cookie } })).status).toBe(401);
    }
    const reset = { token: resetToken, password: 'another password' };
    expect(await answer(await app().post('/auth/password-reset/confirm', reset))).toMatchObject({
      code: 'LINK_INVALID',
    });
  });

  test('sends a notice to the old address', async () => {
    await requestChange(await start());
    await confirm();
    await app().nest.get(MailService).finishBackground();

    expect(
      app()
        .mail.to(OLD)
        .map(({ subject }) => subject),
    ).toEqual(['Your email address was changed']);
  });

  test('a wrong password counts as a failed login, and the link stays valid', async () => {
    await requestChange(await start());
    const token = app().mail.newestToken(NEW);

    for (let index = 0; index < 5; index++) {
      expect(await confirm(token, 'wrong')).toEqual({ status: 401, code: 'INVALID_CREDENTIALS' });
    }
    const delayed = { code: 'TOO_MANY_ATTEMPTS', details: { retryAfterSeconds: 5 } };
    expect(await confirm(token)).toMatchObject(delayed);
    expect(
      await answer(await app().post('/auth/login', { email: OLD, password: PASSWORD })),
    ).toMatchObject(delayed);

    app().clock.advance({ minutes: 1 });
    expect(await confirm(token)).toEqual({ status: 204 });
  });

  test('refuses expired, used and replaced links', async () => {
    const Cookie = await start();
    await requestChange(Cookie);
    const replaced = app().mail.newestToken(NEW);
    await requestChange(Cookie);
    const expired = app().mail.newestToken(NEW);
    const invalid = { status: 400, code: 'LINK_INVALID' };

    expect(await confirm(replaced)).toEqual(invalid);
    app().clock.advance({ minutes: 60 });
    expect(await confirm(expired)).toEqual(invalid);

    await requestChange(Cookie);
    expect(await confirm()).toEqual({ status: 204 });
    expect(await confirm()).toEqual(invalid);
  });

  test('is refused when another account took the address in the meantime', async () => {
    await requestChange(await start());
    await createUser(app(), { email: NEW });

    expect(await confirm()).toEqual({ status: 409, code: 'EMAIL_IN_USE' });
    expect(await loginStatus(OLD)).toBe(200);
  });

  test('succeeds for only one of two accounts that want the same address', async () => {
    const first = await start();
    await createUser(app(), { email: 'other@dorm.test' });
    const second = await logIn(app(), 'other@dorm.test');
    await requestChange(first);
    const firstToken = app().mail.newestToken(NEW);
    await requestChange(second);
    const secondToken = app().mail.newestToken(NEW);

    const answers = await Promise.all([confirm(firstToken), confirm(secondToken)]);

    expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
  });
});
