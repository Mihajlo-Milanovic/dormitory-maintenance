import type { NotificationList } from '@dormitory/shared';
import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { lockUser } from '../src/common/user-lock.js';
import type { User } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, createUser, logIn, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createReport, REPORT } from './support/reports.js';

const app = useTestApp();
const prisma = () => app().nest.get(PrismaService);

type Headers = Record<string, string>;

async function list(headers: Headers, query = '') {
  return readAnswer<NotificationList>(await app().request(`/notifications${query}`, { headers }));
}

/** Who has notifications, by first name. */
async function recipients(): Promise<string[]> {
  const rows = await prisma().notification.findMany({ include: { user: true } });
  return rows.map(({ user }) => user.firstName).sort();
}

/** Saved directly, one minute apart. The first one is the newest. */
async function createNotifications(user: User, count: number): Promise<{ id: string }[]> {
  return prisma().notification.createManyAndReturn({
    data: Array.from({ length: count }, (_, index) => ({
      userId: user.id,
      type: 'job_assigned' as const,
      payload: { reportId: randomUUID(), title: `Job ${index}` },
      createdAt: new Date(Date.UTC(2026, 11, 28, 10, 59 - index)),
    })),
  });
}

test('a new report is announced to the matching janitors and all supervisors', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  await createUser(app(), { role: 'janitor_supervisor', firstName: 'Second' });
  await createUser(app(), {
    role: 'janitor_supervisor',
    firstName: 'Former',
    deactivatedAt: new Date(),
  });
  const plumber = await createJanitor(app(), ['plumbing', 'heating'], { firstName: 'Plumber' });
  await createJanitor(app(), ['electrical'], { firstName: 'Electrician' });
  await createUser(app(), {
    role: 'janitor',
    firstName: 'Deactivated',
    specializations: { create: { category: 'plumbing' } },
    deactivatedAt: new Date(),
  });
  await createUser(app(), { role: 'admin', firstName: 'Admin' });
  const student = await createCaller(app(), 'student');

  const report = await readAnswer<{ id: string }>(
    await app().post('/reports', REPORT, student.headers),
  );
  expect(await recipients()).toEqual(['Ana', 'Plumber', 'Second']); // Ana is the supervisor
  const answer = await list(supervisor.headers);
  expect(answer).toEqual({
    http: 200,
    total: 1,
    unread: 1,
    items: [
      {
        id: answer.items[0]?.id,
        type: 'report_created',
        payload: {
          reportId: report.id,
          title: 'Leaking tap',
          category: 'plumbing',
          severity: 'medium',
        },
        readAt: null,
        createdAt: answer.items[0]?.createdAt,
      },
    ],
  });
  expect(await list(plumber.headers)).toMatchObject({ total: 1 });
  expect(await list(student.headers)).toMatchObject({ total: 0, unread: 0, items: [] });
});

test('nobody is notified about their own report', async () => {
  const plumber = await createJanitor(app(), ['plumbing'], { firstName: 'Reporter' });
  await createJanitor(app(), ['plumbing'], { firstName: 'Other' });
  await app().post('/reports', REPORT, plumber.headers);

  expect(await recipients()).toEqual(['Other']);
});

test('a changed category is a new report only for the newly concerned janitors', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  await createUser(app(), { role: 'janitor_supervisor', firstName: 'Second' });
  await createJanitor(app(), ['plumbing'], { firstName: 'Plumber' });
  await createJanitor(app(), ['heating'], { firstName: 'Heater' });
  await createJanitor(app(), ['plumbing', 'heating'], { firstName: 'Both' });
  const student = await createCaller(app(), 'student');
  const { id } = await createReport(app(), student.user.id);

  // The reporter changes it, so only others are notified.
  await app().patch(`/reports/${id}`, { category: 'heating' }, student.headers);
  expect(await recipients()).toEqual(['Heater']);
  // The same category again is not a change.
  await app().patch(`/reports/${id}`, { category: 'heating', title: 'Pipe' }, student.headers);
  expect(await recipients()).toEqual(['Heater']);

  await app().post(`/reports/${id}/category`, { category: 'plumbing' }, supervisor.headers);
  expect(await recipients()).toEqual(['Ana', 'Heater', 'Plumber']); // Ana is the reporter
});

test('the reporter is notified when the supervisor changes the severity or category', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const student = await createCaller(app(), 'student');
  const { id: reportId } = await createReport(app(), student.user.id, { status: 'in_progress' });
  const change = async (what: string, body: object) => {
    const answer = await app().post(`/reports/${reportId}/${what}`, body, supervisor.headers);
    expect(answer.status).toBe(200);
  };
  await change('severity', { severity: 'high', comment: 'Water is everywhere.' });
  await change('severity', { severity: 'high' }); // the same again
  await change('category', { category: 'heating' });

  const { items, unread } = await list(student.headers);
  expect(unread).toBe(2);
  const title = 'Leaking tap';
  expect(items.map(({ type, payload }) => ({ type, payload }))).toEqual([
    {
      type: 'report_category_changed',
      payload: { reportId, title, from: 'plumbing', to: 'heating' },
    },
    { type: 'report_severity_changed', payload: { reportId, title, from: 'medium', to: 'high' } },
  ]);
  expect(await list(supervisor.headers)).toMatchObject({ total: 0 });
});

test('a janitor gets one notification about a change of their own report', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const heater = await createJanitor(app(), ['heating']);
  const { id } = await createReport(app(), heater.user.id);
  await app().post(`/reports/${id}/category`, { category: 'heating' }, supervisor.headers);

  const { items } = await list(heater.headers);
  expect(items.map(({ type }) => type)).toEqual(['report_category_changed']);
});

test('supervisors and deactivated reporters hear nothing about their reports', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const former = await createUser(app(), { deactivatedAt: new Date() });
  for (const reporterId of [supervisor.user.id, former.id]) {
    const { id } = await createReport(app(), reporterId, { status: 'accepted' });
    await app().post(`/reports/${id}/severity`, { severity: 'high' }, supervisor.headers);
    await app().post(`/reports/${id}/category`, { category: 'heating' }, supervisor.headers);
  }

  expect(await recipients()).toEqual([]);
});

test('other changes and refused ones save no notification', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  await createJanitor(app(), ['plumbing', 'heating']);
  const student = await createCaller(app(), 'student');
  const { id } = await createReport(app(), student.user.id);
  await app().patch(`/reports/${id}`, { severity: 'high', title: 'Tap' }, student.headers);
  await app().post(`/reports/${id}/cancel`, {}, student.headers);

  const refused = [
    await app().patch(`/reports/${id}`, { category: 'heating' }, student.headers),
    await app().post(`/reports/${id}/category`, { category: 'heating' }, supervisor.headers),
    await app().post('/reports', { ...REPORT, title: '' }, student.headers),
  ];
  expect(refused.map(({ status }) => status)).toEqual([409, 409, 400]);
  expect(await recipients()).toEqual([]);
});

test('a report is announced also while the account of a recipient is locked', async () => {
  const { user } = await createCaller(app(), 'janitor_supervisor');
  const student = await createCaller(app(), 'student');

  await prisma().$transaction(async (tx) => {
    await lockUser(tx, user.id);
    // Would wait for the end of this transaction, which waits for the answer.
    const answer = await app().post('/reports', REPORT, student.headers);
    expect(answer.status).toBe(201);
  });
});

test('the newest are first, in pages, with the number of all unread ones', async () => {
  const { user, headers } = await createCaller(app(), 'janitor');
  await createNotifications(user, 3);
  await createNotifications(await createUser(app()), 1);

  const first = await list(headers, '?pageSize=2');
  expect(first.items.map(({ payload }) => payload.title)).toEqual(['Job 0', 'Job 1']);
  expect(first).toMatchObject({ total: 3, unread: 3 });
  const second = await list(headers, '?pageSize=2&page=2');
  expect(second.items.map(({ payload }) => payload.title)).toEqual(['Job 2']);
  expect(await list(headers, '?page=0')).toMatchObject({ http: 400, code: 'VALIDATION_FAILED' });
});

test('one can be marked as read, but only by its owner', async () => {
  const { user, headers } = await createCaller(app(), 'janitor');
  const other = await createCaller(app(), 'janitor_supervisor');
  const [one] = await createNotifications(user, 2);
  const path = `/notifications/${one?.id}/read`;

  expect(await readAnswer(await app().post(path, {}, other.headers))).toEqual({
    http: 404,
    code: 'NOT_FOUND',
  });
  expect(await list(headers)).toMatchObject({ unread: 2 });

  expect((await app().post(path, {}, headers)).status).toBe(204);
  const { items, unread } = await list(headers);
  expect(unread).toBe(1);
  expect(items[0]?.readAt).toEqual(expect.any(String));

  // The first time stays.
  app().clock.advance({ minutes: 5 });
  expect((await app().post(path, {}, headers)).status).toBe(204);
  expect((await list(headers)).items[0]?.readAt).toBe(items[0]?.readAt);

  expect((await app().post('/notifications/x/read', {}, headers)).status).toBe(404);
  expect((await app().post(`/notifications/${randomUUID()}/read`, {}, headers)).status).toBe(404);
});

test('all are marked as read up to the newest one that was seen', async () => {
  const { user, headers } = await createCaller(app(), 'janitor');
  const other = await createUser(app(), { role: 'janitor' });
  await createNotifications(user, 3);
  await createNotifications(other, 1);
  const seen = (await list(headers)).items[1]?.createdAt;

  expect((await app().post('/notifications/read-all', { until: seen }, headers)).status).toBe(204);
  const { items, unread } = await list(headers);
  expect(items.map(({ readAt }) => readAt !== null)).toEqual([false, true, true]);
  expect(unread).toBe(1);
  expect(await list({ Cookie: await logIn(app(), other.email) })).toMatchObject({ unread: 1 });

  const wrong = await app().post('/notifications/read-all', { until: 'now' }, headers);
  expect(await readAnswer(wrong)).toMatchObject({
    http: 400,
    details: [{ field: 'until', code: 'INVALID_VALUE' }],
  });
});

test('a visitor has no notifications', async () => {
  expect((await app().request('/notifications')).status).toBe(401);
  expect((await app().post('/notifications/read-all', {})).status).toBe(401);
});
