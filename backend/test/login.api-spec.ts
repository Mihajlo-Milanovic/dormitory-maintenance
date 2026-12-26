import type { Me } from '@dormitory/shared';
import { describe, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createNewUser, createUser, logIn, PASSWORD } from './support/accounts.js';
import { useTestApp, type TestApp } from './support/app.js';

const EMAIL = 'ana@dorm.test';

interface ErrorBody {
  code: string;
  details?: unknown;
}

async function answer(response: Response): Promise<{ status: number } & ErrorBody> {
  return { status: response.status, ...((await response.json()) as ErrorBody) };
}

async function login(app: TestApp, email = EMAIL, password = 'wrong', headers = {}) {
  return answer(await app.post('/auth/login', { email, password }, headers));
}

/** Sends logins with a wrong password one after another and returns the codes. */
async function failTimes(app: TestApp, count: number, email?: (index: number) => string) {
  const codes: string[] = [];
  for (let index = 0; index < count; index++) {
    codes.push((await login(app, email?.(index))).code);
  }
  return codes;
}

const me = (app: TestApp, cookie?: string) =>
  app.request('/me', { headers: cookie ? { Cookie: cookie } : {} });

describe('login', () => {
  const app = useTestApp();

  test('gives the user and a cookie that scripts cannot read', async () => {
    const user = await createUser(app(), { email: EMAIL, role: 'dorm_manager' });

    const response = await app().post('/auth/login', {
      email: ' ANA@dorm.test',
      password: PASSWORD,
    });

    const expected: Me = {
      id: user.id,
      firstName: 'Ana',
      lastName: 'Ilić',
      email: EMAIL,
      role: 'dorm_manager',
      preferredLocale: 'en',
    };
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(expected);

    const [cookie = ''] = response.headers.getSetCookie();
    expect(cookie).toMatch(
      /^session=[\w-]{43}; Max-Age=604800; Path=\/; .*HttpOnly; SameSite=Lax$/,
    );
    expect(cookie).not.toContain('Secure');

    const read = await me(app(), cookie.split(';')[0]);
    expect(await read.json()).toEqual(expected);
  });

  test('the token of the session is not in the database', async () => {
    await createUser(app(), { email: EMAIL });
    const cookie = await logIn(app(), EMAIL);

    const sessions = await app().nest.get(PrismaService).session.findMany();

    expect(sessions).toHaveLength(1);
    expect(JSON.stringify(sessions)).not.toContain(cookie.split('=')[1]);
  });

  test('a wrong password and an unknown email give the same answer', async () => {
    await createUser(app(), { email: EMAIL });
    const expected = { status: 401, code: 'INVALID_CREDENTIALS' };

    expect(await login(app())).toEqual(expected);
    expect(await login(app(), 'unknown@dorm.test')).toEqual(expected);
  });

  test('the state of the account is answered before the password is checked', async () => {
    await createNewUser(app(), 'new@dorm.test');
    await createUser(app(), { email: 'left@dorm.test', deactivatedAt: new Date() });
    await createUser(app(), {
      email: 'never@dorm.test',
      activatedAt: null,
      passwordHash: null,
      deactivatedAt: new Date(),
    });

    for (const password of ['x', PASSWORD]) {
      expect(await login(app(), 'new@dorm.test', password)).toEqual({
        status: 403,
        code: 'ACCOUNT_NOT_ACTIVATED',
      });
      for (const email of ['left@dorm.test', 'never@dorm.test']) {
        expect(await login(app(), email, password)).toEqual({
          status: 403,
          code: 'ACCOUNT_DEACTIVATED',
        });
      }
    }
  });

  test('missing and wrong values are listed by field', async () => {
    expect(await answer(await app().post('/auth/login', { email: 'ana' }))).toEqual({
      status: 400,
      code: 'VALIDATION_FAILED',
      details: [
        { field: 'email', code: 'EMAIL_INVALID' },
        { field: 'password', code: 'REQUIRED' },
      ],
    });
  });

  test.each(['https://other.example', 'null'])('is refused from %s', async (Origin) => {
    await createUser(app(), { email: EMAIL });

    expect(await login(app(), EMAIL, PASSWORD, { Origin })).toEqual({
      status: 403,
      code: 'INVALID_ORIGIN',
    });
  });
});

describe('limits for one email', () => {
  const app = useTestApp();
  const delayed = (retryAfterSeconds: number) => ({
    status: 429,
    code: 'TOO_MANY_ATTEMPTS',
    details: { retryAfterSeconds },
  });

  test.each([
    ['a wrong password', () => createUser(app(), { email: EMAIL }), 'INVALID_CREDENTIALS'],
    ['an unknown email', () => Promise.resolve(), 'INVALID_CREDENTIALS'],
    ['an account not activated', () => createNewUser(app(), EMAIL), 'ACCOUNT_NOT_ACTIVATED'],
    [
      'a deactivated account',
      () => createUser(app(), { email: EMAIL, deactivatedAt: new Date() }),
      'ACCOUNT_DEACTIVATED',
    ],
  ])('the fifth failure starts the delay for %s', async (_, prepare, code) => {
    await prepare();

    expect(await failTimes(app(), 5)).toEqual(Array(5).fill(code));

    // Also with the right password. It is not checked at all.
    expect(await login(app(), EMAIL, PASSWORD)).toEqual(delayed(5));
    app().clock.advance({ minutes: 5 / 60 });
    expect((await login(app())).code).toBe(code);
    expect(await login(app())).toEqual(delayed(10));
  });

  test('a successful login clears the failures', async () => {
    await createUser(app(), { email: EMAIL });
    await failTimes(app(), 4);
    await logIn(app(), EMAIL);

    expect(await failTimes(app(), 5)).toEqual(Array(5).fill('INVALID_CREDENTIALS'));
  });

  test('50 wrong passwords sent at once do not pass the limit', async () => {
    await createUser(app(), { email: EMAIL });

    const answers = await Promise.all(Array.from({ length: 50 }, () => login(app())));
    const count = (code: string) => answers.filter((answer) => answer.code === code).length;

    expect(count('INVALID_CREDENTIALS')).toBe(5);
    expect(count('TOO_MANY_ATTEMPTS')).toBe(45);
  });
});

describe('limits for one network address', () => {
  const app = useTestApp({ LOGIN_LIMIT_ADDRESS: '6' });
  const stranger = (index: number) => `stranger${index}@dorm.test`;

  test('refuse everyone at the address for 5 minutes', async () => {
    await createUser(app(), { email: EMAIL });
    const cookie = await logIn(app(), EMAIL);
    await failTimes(app(), 6, stranger);

    expect(await login(app(), EMAIL, PASSWORD)).toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
      details: { retryAfterSeconds: 300 },
    });
    // People who are already logged in are not affected.
    expect((await me(app(), cookie)).status).toBe(200);

    app().clock.advance({ minutes: 5 });
    await logIn(app(), EMAIL);
  });

  test('cannot be avoided with a forged header', async () => {
    const codes: string[] = [];
    for (let index = 0; index < 7; index++) {
      const headers = { 'X-Forwarded-For': `10.0.0.${index}` };
      codes.push((await login(app(), stranger(index), 'wrong', headers)).code);
    }

    expect(codes.at(-1)).toBe('TOO_MANY_ATTEMPTS');
  });
});

describe('behind a reverse proxy', () => {
  const app = useTestApp({
    LOGIN_LIMIT_ADDRESS: '2',
    TRUSTED_PROXY: '127.0.0.1',
    APP_URL: 'https://dorm.example',
  });
  const from = (address: string, index: number) =>
    login(app(), `user${index}@dorm.test`, 'wrong', { 'X-Forwarded-For': address });

  test('the address comes from the proxy, not from what the visitor adds', async () => {
    await from('10.0.0.1', 1);
    await from('10.0.0.1', 2);

    expect((await from('10.0.0.1', 3)).code).toBe('TOO_MANY_ATTEMPTS');
    expect((await from('6.6.6.6, 10.0.0.1', 4)).code).toBe('TOO_MANY_ATTEMPTS');
    expect((await from('10.0.0.2', 5)).code).toBe('INVALID_CREDENTIALS');
  });

  test('the cookie is sent only over https', async () => {
    await createUser(app(), { email: EMAIL });
    const response = await app().post('/auth/login', { email: EMAIL, password: PASSWORD });

    expect(response.headers.getSetCookie()[0]).toContain('; Secure');
  });
});

describe('a session', () => {
  const app = useTestApp();

  test('ends after 7 days without use', async () => {
    await createUser(app(), { email: EMAIL });
    const used = await logIn(app(), EMAIL);
    const notUsed = await logIn(app(), EMAIL);

    app().clock.advance({ days: 6 });
    const renewed = await me(app(), used);
    expect(renewed.status).toBe(200);
    expect(renewed.headers.getSetCookie()[0]).toContain(`${used}; Max-Age=604800`);
    expect((await me(app(), used)).headers.getSetCookie()).toEqual([]);

    app().clock.advance({ days: 1 });
    expect((await me(app(), used)).status).toBe(200);
    expect(await answer(await me(app(), notUsed))).toEqual({ status: 401, code: 'NOT_LOGGED_IN' });
  });

  test('that expired is deleted at the next login', async () => {
    await createUser(app(), { email: EMAIL });
    await logIn(app(), EMAIL);
    app().clock.advance({ days: 7 });
    await logIn(app(), EMAIL);

    expect(await app().nest.get(PrismaService).session.count()).toBe(1);
  });

  test('is the only one ended by logging out', async () => {
    await createUser(app(), { email: EMAIL });
    const phone = await logIn(app(), EMAIL);
    const computer = await logIn(app(), EMAIL);

    const response = await app().post('/auth/logout', {}, { Cookie: phone });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^session=; .*Expires=Thu, 01 Jan 1970/);
    expect((await me(app(), phone)).status).toBe(401);
    expect((await me(app(), computer)).status).toBe(200);
  });

  test('of a deactivated user is refused', async () => {
    const { id } = await createUser(app(), { email: EMAIL });
    const cookie = await logIn(app(), EMAIL);
    await app()
      .nest.get(PrismaService)
      .user.update({ where: { id }, data: { deactivatedAt: new Date() } });

    expect((await me(app(), cookie)).status).toBe(401);
  });

  test('is needed for everything that is not public', async () => {
    expect((await me(app())).status).toBe(401);
    expect((await me(app(), 'session=made-up')).status).toBe(401);
    expect((await app().post('/auth/logout')).status).toBe(401);
  });
});
