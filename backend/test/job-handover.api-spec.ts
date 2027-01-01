import type { Account, Category, NotificationList, ReportDetails } from '@dormitory/shared';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { connectLive } from './support/live.js';
import { createJob, createReport } from './support/reports.js';

type Caller = Awaited<ReturnType<typeof createCaller>>;

const app = useTestApp();
const prisma = () => app().nest.get(PrismaService);

let ana: Caller; // the reporter
let nada: Caller; // the supervisor
let dragan: Caller; // the plumber who is deactivated
beforeEach(async () => {
  ana = await createCaller(app(), 'student');
  nada = await createCaller(app(), 'janitor_supervisor');
  dragan = await createJanitor(app(), ['plumbing']);
});

const deactivate = async ({ user }: Caller, { headers }: Caller = nada) =>
  readAnswer<Account & { code?: string }>(
    await app().post(`/accounts/${user.id}/deactivate`, {}, headers),
  );

const get = async (id: string) =>
  readAnswer<ReportDetails>(await app().request(`/reports/${id}`, { headers: nada.headers }));

const news = async ({ headers }: Caller) => {
  const answer = await app().request('/notifications', { headers });
  const { items } = (await answer.json()) as NotificationList;
  return items.map(({ type, payload }) => `${type} ${payload.title}`).sort();
};

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000);

/** A janitor without a session. `lastJob` says how many days ago they were last given a job. */
async function helper(lastJob?: number, paused = 0, category: Category = 'plumbing') {
  const { id } = await createUser(app(), {
    role: 'janitor',
    specializations: { create: { category } },
  });
  const statuses = [
    ...(lastJob === undefined ? [] : ['finished' as const]),
    ...Array<'paused'>(paused).fill('paused'),
  ];
  for (const status of statuses) {
    await createJob(app(), ana.user.id, id, status);
  }
  await prisma().job.updateMany({
    where: { janitorId: id },
    data: { createdAt: daysAgo(lastJob ?? 0) },
  });
  return id;
}

const janitorOf = async ({ id }: { id: string }) => (await get(id)).janitor?.id;

test('the most urgent job goes first, then the oldest, and the last one waits again', async () => {
  const jobs = {
    low: await createJob(app(), ana.user.id, dragan.user.id, 'paused', {
      title: 'Low',
      severity: 'low',
      createdAt: daysAgo(9),
    }),
    newer: await createJob(app(), ana.user.id, dragan.user.id, 'in_progress', {
      title: 'Newer',
      severity: 'high',
      createdAt: daysAgo(1),
    }),
    older: await createJob(app(), ana.user.id, dragan.user.id, 'paused', {
      title: 'Older',
      severity: 'high',
      createdAt: daysAgo(2),
    }),
  };
  const withOneJob = await helper(5, 1);
  const withoutJobs = await helper(1);
  const electrician = await helper(undefined, 0, 'electrical');

  expect(await deactivate(dragan)).toMatchObject({
    http: 200,
    status: 'deactivated',
    unfinishedJobs: 0,
  });
  expect(await janitorOf(jobs.older)).toBe(withoutJobs);
  expect(await janitorOf(jobs.newer)).toBe(withOneJob);
  expect(await get(jobs.low.id)).toMatchObject({
    status: 'waiting',
    janitor: null,
    events: [{ type: 'status_change', fromStatus: 'paused', toStatus: 'waiting' }],
  });
  expect(await get(jobs.older.id)).toMatchObject({
    status: 'accepted',
    events: [{ type: 'job_reassigned', actor: { firstName: nada.user.firstName } }],
  });
  expect(await prisma().job.count({ where: { janitorId: electrician } })).toBe(0);
  expect(await prisma().job.count({ where: { janitorId: dragan.user.id, endedAt: null } })).toBe(0);
});

test('among equals, the one who has waited the longest gets the job', async () => {
  await helper(2);
  const longest = await helper(8);
  const first = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
  await deactivate(dragan);
  expect(await janitorOf(first)).toBe(longest);

  // Someone who never had a job has waited even longer.
  const another = await createJanitor(app(), ['plumbing']);
  await prisma().job.updateMany({
    where: { maintenanceReportId: first.id },
    data: { endedAt: new Date() },
  });
  await prisma().maintenanceReport.update({
    where: { id: first.id },
    data: { status: 'finished' },
  });
  const second = await createJob(app(), ana.user.id, another.user.id, 'in_progress');
  const never = await helper();
  await deactivate(another);
  expect(await janitorOf(second)).toBe(never);
});

test('everyone concerned is notified, also live', async () => {
  const mira = await createJanitor(app(), ['plumbing']);
  const otherSupervisor = await createCaller(app(), 'janitor_supervisor');
  await createJob(app(), ana.user.id, dragan.user.id, 'in_progress', {
    title: 'Flood',
    severity: 'critical',
  });
  await createJob(app(), ana.user.id, dragan.user.id, 'paused', { title: 'Tap', severity: 'low' });
  const live = await connectLive(app(), mira.headers);

  await deactivate(dragan);

  expect(await news(mira)).toEqual(['job_assigned Flood']);
  expect(await news(nada)).toEqual(['report_returned Tap']);
  expect(await news(otherSupervisor)).toEqual(['report_returned Tap']);
  expect(await news(ana)).toEqual(['report_status_changed Flood', 'report_status_changed Tap']);
  await vi.waitFor(() => {
    expect(live.messages.map(({ notification }) => notification.type)).toEqual(['job_assigned']);
  });
});

test('reactivating does not give the jobs back', async () => {
  const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
  await deactivate(dragan);
  const answer = await app().post(`/accounts/${dragan.user.id}/reactivate`, {}, nada.headers);

  expect(await readAnswer(answer)).toMatchObject({ http: 200, account: { unfinishedJobs: 0 } });
  expect(await get(id)).toMatchObject({ status: 'waiting' });
});

test('if anything fails, neither the account nor the jobs change', async () => {
  await helper();
  const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
  const save = vi
    .spyOn(app().nest.get(NotificationsService, { strict: false }), 'save')
    .mockRejectedValueOnce(new Error('test'));

  expect((await deactivate(dragan)).http).toBe(500);
  save.mockRestore();
  expect(await get(id)).toMatchObject({
    status: 'in_progress',
    janitor: { id: dragan.user.id },
    events: [],
  });
  const still = await app().request('/me', { headers: dragan.headers });
  expect(still.status).toBe(200);
});

describe('at the same moment', () => {
  test('a janitor who accepts a report while being deactivated keeps no job', async () => {
    for (let round = 0; round < 5; round++) {
      const janitor = await createJanitor(app(), ['plumbing']);
      const { id } = await createReport(app(), ana.user.id);

      const [deactivated, accepted] = await Promise.all([
        deactivate(janitor),
        app().post(`/reports/${id}/accept`, {}, janitor.headers),
      ]);
      expect(deactivated.http).toBe(200);
      expect([200, 401]).toContain(accepted.status);
      expect(
        await prisma().job.count({ where: { janitorId: janitor.user.id, endedAt: null } }),
      ).toBe(0);
    }
  });

  test('two deactivated janitors do not keep the jobs of each other', async () => {
    const second = await createCaller(app(), 'janitor_supervisor');
    for (let round = 0; round < 5; round++) {
      const first = await createJanitor(app(), ['heating']);
      const other = await createJanitor(app(), ['heating']);
      const data = { category: 'heating' } as const;
      const reports = [
        await createJob(app(), ana.user.id, first.user.id, 'paused', data),
        await createJob(app(), ana.user.id, other.user.id, 'paused', data),
      ];

      const answers = await Promise.all([deactivate(first), deactivate(other, second)]);
      expect(answers.map(({ http }) => http)).toEqual([200, 200]);
      for (const { id } of reports) {
        expect(await get(id)).toMatchObject({ status: 'waiting', janitor: null });
      }
    }
  });
});
