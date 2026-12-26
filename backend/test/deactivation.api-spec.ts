import type { Account, AccountResult } from '@dormitory/shared';
import { beforeEach, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createUser, PASSWORD, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';

const app = useTestApp();
type Caller = Awaited<ReturnType<typeof createCaller>>;

let admin: Caller;
beforeEach(async () => {
  admin = await createCaller(app(), 'admin');
});

const deactivate = async (id: string, { headers } = admin) =>
  readAnswer<Account & { code?: string }>(
    await app().post(`/accounts/${id}/deactivate`, {}, headers),
  );

const reactivate = async (id: string, { headers } = admin) =>
  readAnswer<AccountResult & { code?: string }>(
    await app().post(`/accounts/${id}/reactivate`, {}, headers),
  );

const meStatus = async ({ headers }: Caller) => (await app().request('/me', { headers })).status;

test('the next request of the user is refused, and login says why', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const janitor = await createCaller(app(), 'janitor');
  expect(await meStatus(janitor)).toBe(200);

  expect(await deactivate(janitor.user.id, supervisor)).toMatchObject({
    status: 'deactivated',
    activated: true,
  });

  expect(await meStatus(janitor)).toBe(401);
  const login = { email: janitor.user.email, password: PASSWORD };
  expect(await readAnswer(await app().post('/auth/login', login))).toEqual({
    http: 403,
    code: 'ACCOUNT_DEACTIVATED',
  });
});

test('links stop working', async () => {
  const data = { role: 'porter', firstName: 'Iva', lastName: 'Ivić', email: 'new@dorm.test' };
  const created = await readAnswer<AccountResult>(
    await app().post('/accounts', data, admin.headers),
  );
  const token = app().mail.newestToken('new@dorm.test');
  await deactivate(created.account.id);

  const activation = { token, password: PASSWORD, preferredLocale: 'en' };
  expect(await readAnswer(await app().post('/auth/activate', activation))).toMatchObject({
    code: 'LINK_INVALID',
  });

  // It was never activated, so reactivating it sends a new link.
  expect(await reactivate(created.account.id)).toMatchObject({
    emailSent: true,
    account: { status: 'not_activated' },
  });
  const newToken = app().mail.newestToken('new@dorm.test');
  expect(newToken).not.toBe(token);
  const again = await app().post('/auth/activate', { ...activation, token: newToken });
  expect(again.status).toBe(204);
});

test('repeating it changes nothing', async () => {
  const porter = await createUser(app(), { role: 'porter' });
  const read = () =>
    app()
      .nest.get(PrismaService)
      .user.findUniqueOrThrow({ where: { id: porter.id } });
  await deactivate(porter.id);
  const first = await read();

  expect(await deactivate(porter.id)).toMatchObject({ status: 'deactivated' });
  expect(await read()).toEqual(first);

  await reactivate(porter.id);
  const active = await read();
  expect(await reactivate(porter.id)).toMatchObject({
    http: 200,
    emailSent: null,
    account: { status: 'active' },
  });
  expect(await read()).toEqual(active);
});

test('after reactivation the user logs in with the old password, but old sessions stay ended', async () => {
  const porter = await createCaller(app(), 'porter');
  await deactivate(porter.user.id);
  expect(await reactivate(porter.user.id)).toMatchObject({ emailSent: null });

  expect(await meStatus(porter)).toBe(401);
  const login = { email: porter.user.email, password: PASSWORD };
  expect((await app().post('/auth/login', login)).status).toBe(200);
  expect(app().mail.to(porter.user.email)).toEqual([]);
});

test('administrators cannot deactivate themselves', async () => {
  await createUser(app(), { role: 'admin' });

  expect(await deactivate(admin.user.id)).toEqual({ http: 409, code: 'CANNOT_DEACTIVATE_SELF' });
  expect(await meStatus(admin)).toBe(200);
});

test('when administrators deactivate each other at the same moment, one remains', async () => {
  const second = await createCaller(app(), 'admin');
  const third = await createCaller(app(), 'admin');

  await Promise.all([
    deactivate(second.user.id, admin),
    deactivate(third.user.id, second),
    deactivate(admin.user.id, third),
  ]);

  const statuses = await Promise.all([admin, second, third].map(meStatus));
  expect(statuses).toContain(200);
  expect(statuses).toContain(401);
});

test('two administrators deactivate each other at the same moment: one remains', async () => {
  const second = await createCaller(app(), 'admin');

  const answers = await Promise.all([
    app().post(`/accounts/${second.user.id}/deactivate`, {}, admin.headers),
    app().post(`/accounts/${admin.user.id}/deactivate`, {}, second.headers),
  ]);

  expect(answers.map(({ status }) => status).sort()).toEqual([200, 401]);
  expect((await Promise.all([admin, second].map(meStatus))).sort()).toEqual([200, 401]);
});
