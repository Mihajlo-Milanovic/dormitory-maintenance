import {
  MANAGED_ROLES,
  ROLES,
  type Account,
  type AccountList,
  type AccountResult,
  type Role,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { createAdmin } from '../src/cli/create-admin.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createUser, PASSWORD, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { testDatabaseUrl } from './support/database.js';
import { createRoom } from './support/rooms.js';

const app = useTestApp();
const EMAIL = 'new@dorm.test';
const person = { firstName: 'Iva', lastName: 'Ivić', email: EMAIL };

let admin: Awaited<ReturnType<typeof createCaller>>;
beforeEach(async () => {
  admin = await createCaller(app(), 'admin');
});

async function list(query = '', headers = admin.headers): Promise<AccountList> {
  const response = await app().request(`/accounts${query}`, { headers });
  expect(response.status).toBe(200);
  return (await response.json()) as AccountList;
}

async function get(id: string, headers = admin.headers) {
  return readAnswer<Account>(await app().request(`/accounts/${id}`, { headers }));
}

/** Creates an account through the API and returns the whole answer. */
async function add(data: object = {}, headers = admin.headers) {
  const body = { role: 'porter', ...person, ...data };
  return readAnswer<AccountResult & { code?: string }>(
    await app().post('/accounts', body, headers),
  );
}

async function change(id: string, data: object, headers = admin.headers) {
  return readAnswer<AccountResult & { code?: string }>(
    await app().patch(`/accounts/${id}`, data, headers),
  );
}

async function activate(token: string): Promise<number> {
  const body = { token, password: PASSWORD, preferredLocale: 'sr' };
  return (await app().post('/auth/activate', body)).status;
}

const emails = ({ items }: AccountList) => items.map(({ email }) => email);

describe('who can manage whom', () => {
  test.each(ROLES)('%s', async (role) => {
    const { headers } = await createCaller(app(), role);
    const targets: Partial<Record<Role, string>> = {};
    for (const target of ROLES) {
      targets[target] = (await createUser(app(), { role: target })).id;
    }
    const managed = MANAGED_ROLES[role];
    const room = await createRoom(app());

    // Without any managed role, the whole area is closed.
    const refused = managed.length === 0 ? 403 : 404;
    const answers = await Promise.all(
      ROLES.map(async (target) => {
        const id = targets[target] ?? '';
        const email = `${target}@dorm.test`;
        const specializations = target === 'janitor' ? ['heating'] : undefined;
        const roomId = target === 'student' ? room.id : undefined;
        const statuses = [
          await app().request(`/accounts/${id}`, { headers }),
          await app().patch(`/accounts/${id}`, { firstName: 'Changed' }, headers),
          await app().post(`/accounts/${id}/deactivate`, {}, headers),
          await app().post(`/accounts/${id}/reactivate`, { roomId }, headers),
          await app().post(
            '/accounts',
            { ...person, email, specializations, roomId, role: target },
            headers,
          ),
        ].map(({ status }) => status);
        return [target, statuses] as const;
      }),
    );

    for (const [target, statuses] of answers) {
      const expected = managed.includes(target)
        ? [200, 200, 200, 200, 201]
        : [refused, refused, refused, refused, 403];
      expect(statuses, `${role} manages ${target}`).toEqual(expected);
    }

    const untouched = await app()
      .nest.get(PrismaService)
      .user.findMany({ where: { id: { in: Object.values(targets) }, firstName: 'Ana' } });
    expect(untouched.map((user) => user.role).sort()).toEqual(
      ROLES.filter((target) => !managed.includes(target)).sort(),
    );
  });

  test('the list has only accounts of the own group, also with a filter for another role', async () => {
    const supervisor = await createCaller(app(), 'janitor_supervisor');
    const janitor = await createUser(app(), { role: 'janitor' });

    expect(emails(await list('', supervisor.headers))).toEqual([janitor.email]);
    expect(await list('?role=admin', supervisor.headers)).toEqual({ items: [], total: 0 });
    expect((await list()).total).toBe(2); // the administrator and the supervisor
  });

  test('visitors, unknown accounts and wrong ids are refused', async () => {
    expect((await app().request('/accounts')).status).toBe(401);
    for (const id of ['1', '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e']) {
      expect(await get(id)).toEqual({ http: 404, code: 'NOT_FOUND' });
    }
  });
});

describe('the list', () => {
  beforeEach(async () => {
    const deactivatedAt = new Date();
    const people = [
      { firstName: 'Ćira', lastName: 'Babić', email: 'cira@dorm.test' },
      { firstName: 'Ana', lastName: 'Babić', email: 'ana@dorm.test' },
      { firstName: 'Ana', lastName: 'Zorić', email: 'zoric@dorm.test', deactivatedAt },
      { firstName: 'Mina', lastName: 'Marić', email: 'mina@dorm.test', activatedAt: null },
    ];
    for (const data of people) {
      await createUser(app(), { role: 'porter', ...data });
    }
  });

  test('is ordered by last name and first name', async () => {
    expect(emails(await list('?role=porter'))).toEqual([
      'ana@dorm.test',
      'cira@dorm.test',
      'mina@dorm.test',
      'zoric@dorm.test',
    ]);
  });

  test.each([
    ['?search=ana&role=porter', ['ana@dorm.test', 'zoric@dorm.test']],
    ['?search=babić ana', ['ana@dorm.test']],
    ['?search=ZORIC@', ['zoric@dorm.test']],
    ['?search=nobody', []],
    ['?status=deactivated', ['zoric@dorm.test']],
    ['?status=not_activated', ['mina@dorm.test']],
    ['?status=active&role=porter', ['ana@dorm.test', 'cira@dorm.test']],
  ])('%s finds %j', async (query, expected) => {
    expect(emails(await list(query))).toEqual(expected);
  });

  test('has pages', async () => {
    const page = await list('?role=porter&pageSize=3&page=2');

    expect(page.total).toBe(4);
    expect(emails(page)).toEqual(['zoric@dorm.test']);
    expect(await list('?role=porter&page=9')).toEqual({ items: [], total: 4 });
  });

  test('refuses a query that is not valid', async () => {
    const response = await app().request('/accounts?pageSize=101', { headers: admin.headers });

    expect(await readAnswer(response)).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field: 'pageSize', code: 'OUT_OF_RANGE' }],
    });
  });
});

describe('creating', () => {
  test('sends a link that activates the account', async () => {
    const answer = await add({ email: ' NEW@dorm.test ' });

    expect(answer).toMatchObject({
      http: 201,
      emailSent: true,
      account: { ...person, role: 'porter', status: 'not_activated', emailNotSent: false },
    });
    expect(answer.account).not.toHaveProperty('passwordHash');

    expect(await activate(app().mail.newestToken(EMAIL))).toBe(204);
    expect(await get(answer.account.id)).toMatchObject({
      http: 200,
      activated: true,
      preferredLocale: 'sr',
    });
  });

  test('saves the specializations of a janitor', async () => {
    const { headers } = await createCaller(app(), 'janitor_supervisor');
    const janitor = { role: 'janitor', specializations: ['other', 'plumbing'] };
    const { account } = await add(janitor, headers);

    expect(account.specializations).toEqual(['plumbing', 'other']);
    const changed = await change(account.id, { specializations: ['heating'] }, headers);
    expect(changed).toMatchObject({ http: 200, account: { specializations: ['heating'] } });
    expect(await change(account.id, { specializations: [] }, headers)).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ field: 'specializations', code: 'REQUIRED' }],
    });
  });

  test('refuses an email that is already used and keeps nothing', async () => {
    await createUser(app(), { email: EMAIL });

    expect(await add()).toEqual({ http: 409, code: 'EMAIL_IN_USE' });
    expect((await list()).total).toBe(1);
  });

  test('saves only one of two accounts with the same email', async () => {
    const answers = await Promise.all([add(), add()]);

    expect(answers.map(({ http }) => http).sort()).toEqual([201, 409]);
  });

  test('keeps the account when the email cannot be sent', async () => {
    app().mail.failing = true;
    const answer = await add();

    expect(answer).toMatchObject({
      http: 201,
      emailSent: false,
      account: { emailNotSent: true },
    });
    expect(emails(await list('?emailNotSent=true'))).toEqual([EMAIL]);
  });
});

describe('emails that were not sent', () => {
  test('the mark disappears after a link requested at login is sent', async () => {
    app().mail.failing = true;
    const { account } = await add();
    app().mail.failing = false;

    await app().post('/auth/activation-link', { email: EMAIL });
    await app().nest.get(MailService).finishBackground();

    expect(await get(account.id)).toMatchObject({ emailNotSent: false });
    expect(await list('?emailNotSent=true')).toEqual({ items: [], total: 0 });
    expect(emails(await list('?emailNotSent=false'))).toContain(EMAIL);
  });

  test('a failure in the background is marked', async () => {
    const { account } = await add();
    app().mail.failing = true;

    await app().post('/auth/activation-link', { email: EMAIL });
    await app().nest.get(MailService).finishBackground();

    expect(await get(account.id)).toMatchObject({ emailNotSent: true });
  });

  test('a link printed by the command counts as sent', async () => {
    const args = ['--first-name', 'Iva', '--last-name', 'Ivić', '--email', EMAIL];
    const env = {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(),
      APP_URL: app().config.APP_URL,
    };
    expect(await createAdmin(args, env, () => {})).toBe(0);

    expect((await list('?status=not_activated')).items[0]).toMatchObject({ emailNotSent: false });
  });
});

describe('editing', () => {
  test('correcting the email before activation replaces the link', async () => {
    const { account } = await add({ email: 'typo@dorm.test' });
    const oldToken = app().mail.newestToken('typo@dorm.test');

    const answer = await change(account.id, { email: EMAIL });

    expect(answer).toMatchObject({ http: 200, emailSent: true, account: { email: EMAIL } });
    expect(await activate(oldToken)).toBe(400);
    expect(await activate(app().mail.newestToken(EMAIL))).toBe(204);
  });

  test('the email of an activated account cannot be changed, but the name can', async () => {
    const porter = await createUser(app(), { role: 'porter', email: EMAIL });

    expect(await change(porter.id, { firstName: 'Iva', email: 'thief@dorm.test' })).toEqual({
      http: 409,
      code: 'ACCOUNT_ALREADY_ACTIVATED',
    });
    expect(await get(porter.id)).toMatchObject({ firstName: 'Ana', email: EMAIL });

    // The form also sends the email that was not changed.
    expect(await change(porter.id, { firstName: 'Iva', email: ' New@dorm.test' })).toMatchObject({
      http: 200,
      emailSent: null,
      account: { firstName: 'Iva', email: EMAIL },
    });
    expect(app().mail.to(EMAIL)).toEqual([]);
  });

  test('the same email with a new name sends no new link', async () => {
    const { account } = await add();

    expect(await change(account.id, { firstName: 'Una', email: EMAIL })).toMatchObject({
      emailSent: null,
    });
    expect(app().mail.to(EMAIL)).toHaveLength(1);
    expect(await activate(app().mail.newestToken(EMAIL))).toBe(204);
  });

  test('an email that is already used is refused, and the old link still works', async () => {
    const { account } = await add();

    expect(await change(account.id, { email: admin.user.email })).toEqual({
      http: 409,
      code: 'EMAIL_IN_USE',
    });
    expect(await activate(app().mail.newestToken(EMAIL))).toBe(204);
  });

  test('activation and an email change at the same moment: only one succeeds', async () => {
    const { account } = await add();

    const [activated, changed] = await Promise.all([
      activate(app().mail.newestToken(EMAIL)),
      change(account.id, { email: 'other@dorm.test' }),
    ]);

    expect([
      [204, 409],
      [400, 200],
    ]).toContainEqual([activated, changed.http]);
    const after = await get(account.id);
    expect(after).toMatchObject(
      activated === 204
        ? { activated: true, email: EMAIL }
        : { activated: false, email: 'other@dorm.test' },
    );
  });

  test('correcting a deactivated account sends nothing until it is reactivated', async () => {
    const { account } = await add({ email: 'typo@dorm.test' });
    await app().post(`/accounts/${account.id}/deactivate`, {}, admin.headers);

    expect(await change(account.id, { email: EMAIL })).toMatchObject({
      http: 200,
      emailSent: null,
      account: { status: 'deactivated', emailNotSent: false },
    });
    expect(app().mail.to(EMAIL)).toEqual([]);

    await app().post(`/accounts/${account.id}/reactivate`, {}, admin.headers);
    expect(await activate(app().mail.newestToken(EMAIL))).toBe(204);
  });

  test('specializations are only for janitors, and the role cannot be changed', async () => {
    const porter = await createUser(app(), { role: 'porter' });

    expect(await change(porter.id, { specializations: ['heating'] })).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ field: 'specializations', code: 'INVALID_VALUE' }],
    });
    expect(await change(porter.id, { role: 'admin' })).toMatchObject({
      account: { role: 'porter' },
    });
  });
});
