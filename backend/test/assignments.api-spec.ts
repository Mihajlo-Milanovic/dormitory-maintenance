import type {
  AvailableJanitor,
  NotificationList,
  ReportDetails,
  ReportList,
  ReportStatus,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createJob, createReport } from './support/reports.js';

type Caller = Awaited<ReturnType<typeof createCaller>>;
type Answer = ReportDetails & { http: number; code?: string };

const app = useTestApp();
const prisma = () => app().nest.get(PrismaService);

let ana: Caller; // the reporter
let nada: Caller; // the supervisor
let dragan: Caller; // a plumber
let mira: Caller; // another plumber
beforeEach(async () => {
  ana = await createCaller(app(), 'student');
  nada = await createCaller(app(), 'janitor_supervisor');
  dragan = await createJanitor(app(), ['plumbing'], { firstName: 'Dragan', lastName: 'Domarić' });
  mira = await createJanitor(app(), ['plumbing'], { firstName: 'Mira', lastName: 'Mirić' });
});

const assign = async (
  id: string,
  janitorId: string,
  currentJanitorId: string | null = null,
  comment: string | null = null,
  { headers }: Caller = nada,
): Promise<Answer> =>
  readAnswer<ReportDetails>(
    await app().post(`/reports/${id}/assign`, { janitorId, currentJanitorId, comment }, headers),
  );

const get = async ({ headers }: Caller, id: string): Promise<Answer> =>
  readAnswer<ReportDetails>(await app().request(`/reports/${id}`, { headers }));

const janitors = async (id: string, { headers }: Caller = nada) =>
  app().request(`/reports/${id}/janitors`, { headers });

const titles = async ({ headers }: Caller, view: string) => {
  const answer = await app().request(`/reports?view=${view}`, { headers });
  return ((await answer.json()) as ReportList).items.map(({ title }) => title);
};

/** What a user was notified about, the oldest first. */
const news = async ({ headers }: Caller) => {
  const answer = await app().request('/notifications', { headers });
  const { items } = (await answer.json()) as NotificationList;
  return items
    .map(({ type, payload }) =>
      [type, payload.title, 'status' in payload ? payload.status : ''].join(' ').trim(),
    )
    .sort();
};

const activeJobs = (janitorId: string) =>
  prisma().job.count({
    where: {
      janitorId,
      endedAt: null,
      maintenanceReport: { status: { in: ['accepted', 'in_progress'] } },
    },
  });

const CHANGED = { http: 409, code: 'REPORT_CHANGED' };
const NOT_AVAILABLE = { http: 409, code: 'JANITOR_NOT_AVAILABLE' };
const DRAGAN = { firstName: 'Dragan', lastName: 'Domarić' };
const MIRA = { firstName: 'Mira', lastName: 'Mirić' };

test('the supervisor sees who can get the job, and those who can start first are first', async () => {
  const { id } = await createReport(app(), ana.user.id);
  await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
  await createJob(app(), ana.user.id, mira.user.id, 'paused');
  await createJob(app(), ana.user.id, mira.user.id, 'finished');
  const plumber = {
    role: 'janitor',
    specializations: { create: { category: 'plumbing' } },
  } as const;
  const free = await createUser(app(), { ...plumber, firstName: 'Žika', lastName: 'Žikić' });
  await createUser(app(), { ...plumber, activatedAt: null });
  await createUser(app(), { ...plumber, deactivatedAt: new Date() });
  await createUser(app(), { role: 'janitor', specializations: { create: { category: 'other' } } });

  expect((await (await janitors(id)).json()) as AvailableJanitor[]).toEqual([
    {
      id: free.id,
      firstName: 'Žika',
      lastName: 'Žikić',
      unfinishedJobs: 0,
      hasActiveJob: false,
    },
    { id: mira.user.id, ...MIRA, unfinishedJobs: 1, hasActiveJob: false },
    { id: dragan.user.id, ...DRAGAN, unfinishedJobs: 1, hasActiveJob: true },
  ]);

  // Whoever has the job cannot get it again.
  await assign(id, free.id);
  const others = (await (await janitors(id)).json()) as AvailableJanitor[];
  expect(others.map((janitor) => janitor.id)).toEqual([mira.user.id, dragan.user.id]);
});

test('an assigned job becomes the active one, and the earlier one is paused', async () => {
  const marko = await createCaller(app(), 'student');
  const earlier = await createJob(app(), marko.user.id, dragan.user.id, 'in_progress', {
    title: 'Drain',
  });
  const { id } = await createReport(app(), ana.user.id, { title: 'Flood' });

  const answer = await assign(id, dragan.user.id, null, ' Come quickly ');
  expect(answer).toMatchObject({
    http: 200,
    status: 'accepted',
    janitor: { id: dragan.user.id, ...DRAGAN },
    events: [
      {
        type: 'job_assigned',
        fromStatus: 'waiting',
        toStatus: 'accepted',
        janitor: DRAGAN,
        comment: 'Come quickly',
      },
    ],
  });
  expect(await get(marko, earlier.id)).toMatchObject({
    status: 'paused',
    events: [{ type: 'job_paused', pauseReason: 'urgent_job', comment: null }],
  });

  expect(await news(dragan)).toEqual(['job_assigned Flood']);
  expect(await news(ana)).toEqual(['report_status_changed Flood accepted']);
  expect(await news(marko)).toEqual(['report_status_changed Drain paused']);
  expect(await news(nada)).toEqual([]);
  expect(await news(mira)).toEqual([]);
});

test('a reassigned job starts again with the new janitor', async () => {
  const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress', {
    title: 'Flood',
  });
  const estimate = { value: 2, unit: 'hours' };
  await app().put(`/reports/${id}/estimate`, estimate, dragan.headers);

  const answer = await assign(id, mira.user.id, dragan.user.id);
  expect(answer).toMatchObject({
    http: 200,
    status: 'accepted',
    janitor: { id: mira.user.id },
    estimate: null,
  });
  expect(answer.events.at(-1)).toMatchObject({ type: 'job_reassigned', janitor: MIRA });
  expect(await news(dragan)).toEqual(['job_taken_away Flood']);
  expect(await news(mira)).toEqual(['job_assigned Flood']);

  // The previous janitor can still open the report, but not change it.
  expect(await get(dragan, id)).toMatchObject({ http: 200, actions: [] });
  const started = await app().post(`/reports/${id}/start`, {}, dragan.headers);
  expect(started.status).toBe(409);
  expect(await titles(dragan, 'earlier')).toEqual(['Flood']);
  expect(await titles(dragan, 'current')).toEqual([]);

  // After getting it back, it is only among the current ones.
  expect(await assign(id, dragan.user.id, mira.user.id)).toMatchObject({ http: 200 });
  expect(await titles(dragan, 'current')).toEqual(['Flood']);
  expect(await titles(dragan, 'earlier')).toEqual([]);
});

test('a janitor who reported the problem is told only about the job', async () => {
  const { id } = await createReport(app(), dragan.user.id, { title: 'Flood' });
  await assign(id, dragan.user.id);

  expect(await news(dragan)).toEqual(['job_assigned Flood']);
});

describe('refused', () => {
  test.each([
    ['without the specialization', { specializations: { create: { category: 'other' } } }],
    ['whose account is not activated', { activatedAt: null }],
    ['whose account is deactivated', { deactivatedAt: new Date() }],
    ['who is not a janitor', { role: 'porter' }],
  ] as const)('someone %s', async (_, change) => {
    const specializations = { create: { category: 'plumbing' as const } };
    const person = await createUser(app(), { role: 'janitor', specializations, ...change });
    const { id } = await createReport(app(), ana.user.id);

    expect(await assign(id, person.id)).toMatchObject(NOT_AVAILABLE);
    expect(await get(ana, id)).toMatchObject({ status: 'waiting', events: [] });
  });

  test('whoever already has the job', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'paused');

    expect(await assign(id, dragan.user.id, dragan.user.id)).toMatchObject(NOT_AVAILABLE);
    expect(await get(ana, id)).toMatchObject({ status: 'paused', events: [] });
  });

  test('a decision made before someone else got the job', async () => {
    const earlier = await createJob(app(), ana.user.id, mira.user.id, 'in_progress');
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'accepted');

    expect(await assign(id, mira.user.id, null)).toMatchObject(CHANGED);
    expect(await assign(id, mira.user.id, ana.user.id)).toMatchObject(CHANGED);
    expect(await get(ana, id)).toMatchObject({ janitor: { id: dragan.user.id } });
    expect(await get(ana, earlier.id)).toMatchObject({ status: 'in_progress', events: [] });
  });

  test.each(['finished', 'cancelled'] as const)('a %s report', async (status: ReportStatus) => {
    const { id } =
      status === 'finished'
        ? await createJob(app(), ana.user.id, dragan.user.id, status)
        : await createReport(app(), ana.user.id, { status });
    const current = status === 'finished' ? dragan.user.id : null;

    expect(await assign(id, mira.user.id, current)).toMatchObject(CHANGED);
    expect(await readAnswer(await janitors(id))).toMatchObject(CHANGED);
  });

  test('everyone except the supervisor', async () => {
    const { id } = await createReport(app(), ana.user.id);
    const callers = [ana, dragan];
    for (const role of ['porter', 'dorm_manager', 'admin'] as const) {
      callers.push(await createCaller(app(), role));
    }

    for (const caller of callers) {
      expect((await assign(id, mira.user.id, null, null, caller)).http).toBe(403);
      expect((await janitors(id, caller)).status).toBe(403);
    }
  });
});

describe('at the same moment', () => {
  test('assigning while the janitor accepts another report leaves one active job', async () => {
    for (let round = 0; round < 5; round++) {
      await prisma().job.deleteMany();
      const urgent = await createReport(app(), ana.user.id);
      const other = await createReport(app(), ana.user.id);

      const [assigned, accepted] = await Promise.all([
        assign(urgent.id, dragan.user.id),
        app().post(`/reports/${other.id}/accept`, {}, dragan.headers),
      ]);
      expect(assigned.http).toBe(200);
      expect([200, 409]).toContain(accepted.status);
      expect(await activeJobs(dragan.user.id)).toBe(1);
      expect(await get(nada, urgent.id)).toMatchObject({ status: 'accepted' });
    }
  });

  test('two supervisors exchange the jobs of two janitors without blocking each other', async () => {
    const second = await createCaller(app(), 'janitor_supervisor');
    for (let round = 0; round < 5; round++) {
      await prisma().job.deleteMany();
      const first = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
      const other = await createJob(app(), ana.user.id, mira.user.id, 'in_progress');

      const answers = await Promise.all([
        assign(first.id, mira.user.id, dragan.user.id),
        assign(other.id, dragan.user.id, mira.user.id, null, second),
      ]);
      expect(answers.map(({ http }) => http)).toEqual([200, 200]);
      expect(await get(nada, first.id)).toMatchObject({ janitor: { id: mira.user.id } });
      expect(await get(nada, other.id)).toMatchObject({ janitor: { id: dragan.user.id } });
      expect(await activeJobs(dragan.user.id)).toBeLessThanOrEqual(1);
      expect(await activeJobs(mira.user.id)).toBeLessThanOrEqual(1);
    }
  });

  test('of two supervisors who give away one report, the second is told that it changed', async () => {
    const second = await createCaller(app(), 'janitor_supervisor');
    const { id } = await createReport(app(), ana.user.id);

    const answers = await Promise.all([
      assign(id, mira.user.id),
      assign(id, dragan.user.id, null, null, second),
    ]);
    expect(answers.map(({ http }) => http).sort()).toEqual([200, 409]);
    expect(await prisma().job.count({ where: { endedAt: null } })).toBe(1);
  });
});
