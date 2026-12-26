import type { Locale } from '@dormitory/shared';
import { describe, expect, test } from 'vitest';
import { EmailTokenService } from '../src/auth/email-token.service.js';
import { lockUser } from '../src/common/user-lock.js';
import type { EmailTokenPurpose } from '../src/generated/prisma/client.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createNewUser, createUser, logIn } from './support/accounts.js';
import { useTestApp, type TestApp } from './support/app.js';

const EMAIL = 'new@dorm.test';
const PASSWORD = 'my new password';

async function activate(app: TestApp, token: string, preferredLocale: Locale = 'en') {
  const response = await app.post('/auth/activate', { token, password: PASSWORD, preferredLocale });
  const text = await response.text();
  return text ? (JSON.parse(text) as { code: string }).code : response.status;
}

/** Requests a link and waits until the work in the background is finished. */
async function requestLink(app: TestApp, email = EMAIL) {
  const response = await app.post('/auth/activation-link', { email });
  await app.nest.get(MailService).finishBackground();
  return { status: response.status, body: await response.text() };
}

const sameAnswer = { status: 204, body: '' };

describe('activating an account', () => {
  const app = useTestApp();
  const prisma = () => app().nest.get(PrismaService);

  test('saves the password and the chosen language, without logging in', async () => {
    const { user, token } = await createNewUser(app());

    expect(await activate(app(), token, 'sr')).toBe(204);

    const saved = await prisma().user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved.preferredLocale).toBe('sr');
    expect(saved.activatedAt).not.toBeNull();
    expect(saved.passwordHash).not.toContain(PASSWORD);
    expect(await prisma().session.count()).toBe(0);
    await logIn(app(), EMAIL, PASSWORD);
  });

  test('works until 72 hours pass', async () => {
    const first = await createNewUser(app(), 'first@dorm.test');
    const second = await createNewUser(app(), 'second@dorm.test');

    app().clock.advance({ days: 3, minutes: -1 });
    expect(await activate(app(), first.token)).toBe(204);
    app().clock.advance({ minutes: 1 });
    expect(await activate(app(), second.token)).toBe('LINK_INVALID');
  });

  test('works once', async () => {
    const { token } = await createNewUser(app());

    expect(await activate(app(), token)).toBe(204);
    expect(await activate(app(), token)).toBe('LINK_INVALID');
  });

  test('succeeds for only one of two requests at the same moment', async () => {
    const { token } = await createNewUser(app());

    const answers = await Promise.all([activate(app(), token), activate(app(), token)]);

    expect(answers.map(String).sort()).toEqual(['204', 'LINK_INVALID']);
  });

  test.each(['password_reset', 'email_change'] satisfies EmailTokenPurpose[])(
    'does not accept a link for %s',
    async (purpose) => {
      const { user } = await createNewUser(app());
      const { url } = await prisma().$transaction((tx) =>
        app().nest.get(EmailTokenService).create(tx, user.id, purpose),
      );

      expect(await activate(app(), url.split('#token=')[1] ?? '')).toBe('LINK_INVALID');
    },
  );

  test('does not accept made-up links', async () => {
    expect(await activate(app(), 'made-up')).toBe('LINK_INVALID');
    expect(await activate(app(), '')).toBe('LINK_INVALID');
  });

  test('waits for a deactivation that is in progress, and is then refused', async () => {
    const { user, token } = await createNewUser(app());
    const tokens = app().nest.get(EmailTokenService);
    let activation: Promise<unknown> | undefined;

    await prisma().$transaction(async (tx) => {
      await lockUser(tx, user.id);
      activation = activate(app(), token);
      await new Promise((resolve) => setTimeout(resolve, 300));
      await tx.user.update({ where: { id: user.id }, data: { deactivatedAt: new Date() } });
      await tokens.invalidateAll(tx, user.id);
    });

    expect(await activation).toBe('LINK_INVALID');
    const saved = await prisma().user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved).toMatchObject({ activatedAt: null, passwordHash: null });
  });

  test('a short password does not use up the link', async () => {
    const { token } = await createNewUser(app());
    const response = await app().post('/auth/activate', {
      token,
      password: 'short',
      preferredLocale: 'en',
    });

    expect(await response.json()).toEqual({
      code: 'VALIDATION_FAILED',
      details: [{ field: 'password', code: 'PASSWORD_TOO_SHORT' }],
    });
    expect(await activate(app(), token)).toBe(204);
  });
});

describe('requesting a new link', () => {
  const app = useTestApp({ LINK_LIMIT_ADDRESS: '5' });
  const prisma = () => app().nest.get(PrismaService);

  test('sends one that replaces the previous one', async () => {
    const { token } = await createNewUser(app());

    expect(await requestLink(app(), ' NEW@dorm.test ')).toEqual(sameAnswer);

    expect(app().mail.to(EMAIL)).toHaveLength(1);
    expect(app().mail.to(EMAIL)[0]?.subject).toBe('Activate your dormitory account');
    expect(await activate(app(), token)).toBe('LINK_INVALID');
    expect(await activate(app(), app().mail.newestToken(EMAIL))).toBe(204);
  });

  test('saves that the email was sent, but not when sending fails', async () => {
    await createNewUser(app());
    const notSent = () => prisma().emailToken.count({ where: { usedAt: null, sentAt: null } });

    app().mail.failing = true;
    expect(await requestLink(app())).toEqual(sameAnswer);
    expect(await notSent()).toBe(1);

    app().mail.failing = false;
    await requestLink(app());
    expect(await notSent()).toBe(0);
  });

  test('gives the same answer when there is nothing to activate, and sends nothing', async () => {
    await createUser(app(), { email: 'active@dorm.test' });
    await createUser(app(), {
      email: 'never@dorm.test',
      activatedAt: null,
      passwordHash: null,
      deactivatedAt: new Date(),
    });

    for (const email of ['unknown@dorm.test', 'active@dorm.test', 'never@dorm.test']) {
      expect(await requestLink(app(), email)).toEqual(sameAnswer);
      expect(app().mail.to(email)).toEqual([]);
    }
    expect(await prisma().emailToken.count()).toBe(0);
  });

  test('the fourth in an hour gives the same answer, but sends nothing', async () => {
    await createNewUser(app());

    for (let index = 0; index < 4; index++) {
      expect(await requestLink(app())).toEqual(sameAnswer);
    }
    expect(app().mail.to(EMAIL)).toHaveLength(3);

    app().clock.advance({ minutes: 60 });
    await requestLink(app());
    expect(app().mail.to(EMAIL)).toHaveLength(4);
  });

  test('is refused when there are too many from one network address', async () => {
    for (let index = 0; index < 5; index++) {
      await requestLink(app(), `user${index}@dorm.test`);
    }

    const { status, body } = await requestLink(app());

    expect(status).toBe(429);
    expect(JSON.parse(body)).toEqual({
      code: 'TOO_MANY_ATTEMPTS',
      details: { retryAfterSeconds: 300 },
    });
  });
});
