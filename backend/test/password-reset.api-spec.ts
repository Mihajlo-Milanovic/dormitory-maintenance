import { expect, test } from 'vitest';
import { EmailTokenService } from '../src/auth/email-token.service.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createNewUser, createUser, logIn, PASSWORD } from './support/accounts.js';
import { useTestApp } from './support/app.js';

const app = useTestApp();
const EMAIL = 'ana@dorm.test';
const NEW_PASSWORD = 'my new password';

/** Requests a link and waits until the work in the background is finished. */
async function requestLink(email = EMAIL) {
  const response = await app().post('/auth/password-reset/request', { email });
  await app().nest.get(MailService).finishBackground();
  return { status: response.status, body: await response.text() };
}

async function confirm(token: string, password = NEW_PASSWORD) {
  const response = await app().post('/auth/password-reset/confirm', { token, password });
  const text = await response.text();
  return text ? (JSON.parse(text) as { code: string }).code : response.status;
}

async function loginStatus(password: string): Promise<number> {
  return (await app().post('/auth/login', { email: EMAIL, password })).status;
}

const meStatus = async (cookie: string) =>
  (await app().request('/me', { headers: { Cookie: cookie } })).status;

test('the new password works, the old one does not, and all sessions end', async () => {
  await createUser(app(), { email: EMAIL });
  const cookies = [await logIn(app(), EMAIL), await logIn(app(), EMAIL)];

  await requestLink();
  expect(app().mail.to(EMAIL)[0]?.subject).toBe('Choose a new password');
  expect(app().mail.to(EMAIL)[0]?.text).toContain('http://localhost:4200/new-password#token=');
  // Nothing changes until the form is sent.
  expect(await meStatus(cookies[0] ?? '')).toBe(200);

  expect(await confirm(app().mail.newestToken(EMAIL))).toBe(204);

  for (const cookie of cookies) {
    expect(await meStatus(cookie)).toBe(401);
  }
  expect(await loginStatus(PASSWORD)).toBe(401);
  expect(await loginStatus(NEW_PASSWORD)).toBe(200);
});

test('gives the same answer for accounts that get no email', async () => {
  await createUser(app(), { email: EMAIL });
  await createNewUser(app(), 'new@dorm.test');
  await createUser(app(), { email: 'left@dorm.test', deactivatedAt: new Date() });

  const answer = await requestLink();
  expect(answer).toEqual({ status: 204, body: '' });
  for (const email of ['unknown@dorm.test', 'new@dorm.test', 'left@dorm.test']) {
    expect(await requestLink(email)).toEqual(answer);
    expect(app().mail.to(email)).toEqual([]);
  }
});

test('a link is valid for 1 hour', async () => {
  await createUser(app(), { email: EMAIL });
  await requestLink();
  app().clock.advance({ minutes: 60 });

  expect(await confirm(app().mail.newestToken(EMAIL))).toBe('LINK_INVALID');
});

test('used and replaced links do not work', async () => {
  await createUser(app(), { email: EMAIL });
  await requestLink();
  const replaced = app().mail.newestToken(EMAIL);
  await requestLink();
  const used = app().mail.newestToken(EMAIL);

  expect(await confirm(replaced)).toBe('LINK_INVALID');
  expect(await confirm(used)).toBe(204);
  expect(await confirm(used)).toBe('LINK_INVALID');
});

test('a link for activation cannot set a new password', async () => {
  const { token } = await createNewUser(app());

  expect(await confirm(token)).toBe('LINK_INVALID');
});

test('a password that is too short does not use up the link', async () => {
  await createUser(app(), { email: EMAIL });
  await requestLink();
  const token = app().mail.newestToken(EMAIL);

  expect(await confirm(token, 'short')).toBe('VALIDATION_FAILED');
  expect(await confirm(token)).toBe(204);
});

test('an email change requested before the reset cannot be finished after it', async () => {
  const { id } = await createUser(app(), { email: EMAIL });
  const { url } = await app()
    .nest.get(PrismaService)
    .$transaction((tx) =>
      app().nest.get(EmailTokenService).create(tx, id, 'email_change', 'thief@dorm.test'),
    );
  await requestLink();
  await confirm(app().mail.newestToken(EMAIL));

  const response = await app().post('/auth/email-change/confirm', {
    token: url.split('#token=')[1],
    password: NEW_PASSWORD,
  });

  expect(await response.json()).toEqual({ code: 'LINK_INVALID' });
});

test('activation and reset links for one email are counted together', async () => {
  await createUser(app(), { email: EMAIL });
  await app().post('/auth/activation-link', { email: EMAIL });
  await app().post('/auth/activation-link', { email: EMAIL });

  for (let index = 0; index < 2; index++) {
    expect((await requestLink()).status).toBe(204);
  }

  expect(app().mail.to(EMAIL)).toHaveLength(1);
});
