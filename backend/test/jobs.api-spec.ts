import {
  REPORT_STATUSES,
  type NotificationList,
  type ReportAction,
  type ReportDetails,
  type ReportList,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import type { MaintenanceReport } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createJob, createReport, REPORT } from './support/reports.js';

type Caller = Awaited<ReturnType<typeof createCaller>>;
type Answer = ReportDetails & { http: number; code?: string };

const app = useTestApp();
const prisma = () => app().nest.get(PrismaService);

let ana: Caller; // the reporter
let dragan: Caller; // a plumber
let mira: Caller; // another plumber
beforeEach(async () => {
  ana = await createCaller(app(), 'student');
  dragan = await createJanitor(app(), ['plumbing'], { firstName: 'Dragan', lastName: 'Domarić' });
  mira = await createJanitor(app(), ['plumbing'], { firstName: 'Mira', lastName: 'Mirić' });
});

const get = async ({ headers }: Caller, id: string): Promise<Answer> =>
  readAnswer<ReportDetails>(await app().request(`/reports/${id}`, { headers }));

const send = async ({ headers }: Caller, path: string, data: object = {}): Promise<Answer> =>
  readAnswer<ReportDetails>(await app().post(`/reports/${path}`, data, headers));

const estimate = async ({ headers }: Caller, id: string, data: object): Promise<Answer> =>
  readAnswer<ReportDetails>(await app().put(`/reports/${id}/estimate`, data, headers));

const titles = async ({ headers }: Caller, query: string) => {
  const answer = await app().request(`/reports?${query}`, { headers });
  return ((await answer.json()) as ReportList).items.map(({ title }) => title);
};

const types = (report: Answer) => report.events.map(({ type }) => type);

/** What the reports of a user were announced to have become, the oldest first. */
const announced = async ({ headers }: Caller) => {
  const answer = await app().request('/notifications', { headers });
  const { items } = (await answer.json()) as NotificationList;
  return items
    .flatMap(({ type, payload }) =>
      type === 'report_status_changed' ? [`${payload.title}: ${payload.status}`] : [],
    )
    .reverse();
};

const statuses = async (...reports: MaintenanceReport[]) =>
  Promise.all(
    reports.map(
      async ({ id }) =>
        (await prisma().maintenanceReport.findUniqueOrThrow({ where: { id } })).status,
    ),
  );

const ACTIONS: Partial<Record<ReportAction, (caller: Caller, id: string) => Promise<Answer>>> = {
  accept: (caller, id) => send(caller, `${id}/accept`),
  start: (caller, id) => send(caller, `${id}/start`),
  finish: (caller, id) => send(caller, `${id}/finish`),
  estimate: (caller, id) => estimate(caller, id, { value: 2, unit: 'hours' }),
  request_supplies: (caller, id) =>
    send(caller, `${id}/supply-requests`, { items: [{ name: 'Washer', quantity: 2 }] }),
};

const CHANGED = { http: 409, code: 'REPORT_CHANGED' };
const TAKEN = { http: 409, code: 'REPORT_TAKEN' };
const NOT_FOUND = { http: 404, code: 'NOT_FOUND' };
const FORBIDDEN = { http: 403, code: 'FORBIDDEN' };

test('a janitor does a repair from the beginning to the end', async () => {
  const { id } = await createReport(app(), ana.user.id);

  const accepted = await send(dragan, `${id}/accept`);
  const name = { firstName: 'Dragan', lastName: 'Domarić' };
  expect(accepted).toMatchObject({
    http: 200,
    status: 'accepted',
    janitor: { id: dragan.user.id, ...name },
    estimate: null,
    actions: ['start', 'estimate'],
  });
  expect(await estimate(dragan, id, { value: 2, unit: 'hours' })).toMatchObject({
    http: 200,
    estimate: { value: 2, unit: 'hours' },
  });
  expect(await send(dragan, `${id}/start`)).toMatchObject({
    status: 'in_progress',
    actions: ['finish', 'estimate', 'request_supplies'],
  });
  const finished = await send(dragan, `${id}/finish`, { comment: ' New washer ' });

  // The janitor and the estimate stay visible.
  expect(finished).toMatchObject({
    status: 'finished',
    janitor: { id: dragan.user.id },
    estimate: { value: 2, unit: 'hours' },
    actions: [],
  });
  const seen = await get(ana, id);
  expect(seen.events).toEqual(finished.events);
  expect(seen.events).toMatchObject([
    { type: 'job_accepted', fromStatus: 'waiting', toStatus: 'accepted', janitor: name },
    { type: 'time_estimate_updated', estimate: { value: 2, unit: 'hours' } },
    { type: 'job_started', fromStatus: 'accepted', toStatus: 'in_progress' },
    { type: 'job_finished', toStatus: 'finished', actor: name, comment: 'New washer' },
  ]);
  expect(await announced(ana)).toEqual([
    'Leaking tap: accepted',
    'Leaking tap: in_progress',
    'Leaking tap: finished',
  ]);
  expect(JSON.stringify(seen)).not.toContain('@');
});

describe('who can do what', () => {
  // Many requests one after the other, so it needs more time on a slow computer.
  test(
    'exactly the listed actions are accepted, in every status',
    { timeout: 20_000 },
    async () => {
      // The one who has the job, and another one with the same specialization.
      for (const status of REPORT_STATUSES) {
        for (const caller of [dragan, mira]) {
          for (const [action, run] of Object.entries(ACTIONS)) {
            await prisma().job.deleteMany();
            const open = status === 'waiting' || status === 'cancelled';
            const { id } = open
              ? await createReport(app(), ana.user.id, { status })
              : await createJob(app(), ana.user.id, dragan.user.id, status);
            const before = await get(caller, id);
            const { http } = await run(caller, id);

            const listed = before.http === 200 && before.actions.includes(action as ReportAction);
            expect([status, caller.user.firstName, action, http === 200]).toEqual([
              status,
              caller.user.firstName,
              action,
              listed,
            ]);
          }
        }
      }
    },
  );

  test('other roles cannot take any step', async () => {
    const { id } = await createReport(app(), ana.user.id);
    const nada = await createCaller(app(), 'janitor_supervisor');

    for (const run of Object.values(ACTIONS)) {
      expect(await run(ana, id)).toEqual(FORBIDDEN);
      expect(await run(nada, id)).toEqual(FORBIDDEN);
    }
    expect((await app().post(`/reports/${id}/accept`)).status).toBe(401);
  });

  test('a janitor without the specialization cannot accept', async () => {
    const electrician = await createJanitor(app(), ['electrical']);
    const { id } = await createReport(app(), ana.user.id);
    const own = await createReport(app(), electrician.user.id);

    expect(await send(electrician, `${id}/accept`)).toEqual(NOT_FOUND);
    // They can open their own report, so it is not a secret that it exists.
    expect(await send(electrician, `${own.id}/accept`)).toEqual(FORBIDDEN);
  });

  test('a janitor can repair what they reported', async () => {
    const { id } = await createReport(app(), dragan.user.id);

    expect(await send(dragan, `${id}/accept`)).toMatchObject({ http: 200, status: 'accepted' });
    expect(await announced(dragan)).toEqual([]);
  });

  test('a janitor who reported it cannot take a step in the job of another', async () => {
    const { id } = await createJob(app(), dragan.user.id, mira.user.id, 'in_progress');

    expect(await send(dragan, `${id}/finish`)).toEqual(CHANGED);
    expect(await send(dragan, `${id}/start`)).toEqual(CHANGED);
    expect(await ACTIONS.estimate?.(dragan, id)).toEqual(CHANGED);
  });

  test('a janitor keeps a job after losing the specialization', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'accepted');
    await prisma().janitorSpecialization.deleteMany({ where: { janitorId: dragan.user.id } });

    expect(await send(dragan, `${id}/start`)).toMatchObject({ http: 200 });
    expect(await send(dragan, `${id}/finish`)).toMatchObject({ http: 200 });
  });

  test('an id that does not exist is not found', async () => {
    for (const id of ['tap', '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e']) {
      for (const run of Object.values(ACTIONS)) {
        expect(await run(dragan, id)).toEqual(NOT_FOUND);
      }
    }
  });
});

describe('accepting', () => {
  test('a minute later the report is taken', async () => {
    const { id } = await createReport(app(), ana.user.id);
    await send(dragan, `${id}/accept`);

    expect(await send(mira, `${id}/accept`)).toEqual(TAKEN);
    expect(await get(mira, id)).toEqual(NOT_FOUND);
    // The second press of the same janitor does not claim that someone else has it.
    expect(await send(dragan, `${id}/accept`)).toEqual(CHANGED);

    await send(dragan, `${id}/start`);
    await send(dragan, `${id}/finish`);
    expect(await send(mira, `${id}/accept`)).toEqual(TAKEN);
  });

  test('a cancelled report has changed', async () => {
    const { id } = await createReport(app(), ana.user.id);
    await send(ana, `${id}/cancel`);

    expect(await send(mira, `${id}/accept`)).toEqual(CHANGED);
  });

  test('only an active job prevents it', async () => {
    const report = await createReport(app(), ana.user.id);

    for (const status of ['accepted', 'in_progress'] as const) {
      const job = await createJob(app(), ana.user.id, dragan.user.id, status);
      // It is still offered, and the refusal explains why.
      expect(await get(dragan, report.id)).toMatchObject({ actions: ['accept'] });
      expect(await send(dragan, `${report.id}/accept`)).toEqual({
        http: 409,
        code: 'ACTIVE_JOB_EXISTS',
      });
      await prisma().maintenanceReport.delete({ where: { id: job.id } });
    }
    for (const status of ['paused', 'waiting_for_supplies', 'finished'] as const) {
      await createJob(app(), ana.user.id, dragan.user.id, status);
    }
    expect(await send(dragan, `${report.id}/accept`)).toMatchObject({ http: 200 });
  });

  test('two janitors at the same moment: one gets the job', async () => {
    for (let round = 0; round < 5; round += 1) {
      await prisma().job.deleteMany();
      const { id } = await createReport(app(), ana.user.id);
      const answers = await Promise.all([dragan, mira].map((one) => send(one, `${id}/accept`)));

      expect(answers.map(({ http }) => http).sort()).toEqual([200, 409]);
      expect(answers.find(({ http }) => http === 409)).toEqual(TAKEN);
      expect(types(await get(ana, id))).toEqual(['job_accepted']);
      expect(await prisma().job.count()).toBe(1);
    }
  });

  test('two reports at the same moment: the janitor gets one', async () => {
    const reports = [
      await createReport(app(), ana.user.id),
      await createReport(app(), ana.user.id),
    ];
    const answers = await Promise.all(reports.map(({ id }) => send(dragan, `${id}/accept`)));

    expect(answers.map(({ http }) => http).sort()).toEqual([200, 409]);
    expect(answers.find(({ http }) => http === 409)?.code).toBe('ACTIVE_JOB_EXISTS');
    expect((await statuses(...reports)).sort()).toEqual(['accepted', 'waiting']);
  });

  test('two janitors accept the reports of each other at the same moment', async () => {
    for (let round = 0; round < 5; round += 1) {
      await prisma().job.deleteMany();
      const byDragan = await createReport(app(), dragan.user.id);
      const byMira = await createReport(app(), mira.user.id);
      const answers = await Promise.all([
        send(dragan, `${byMira.id}/accept`),
        send(mira, `${byDragan.id}/accept`),
      ]);

      expect(answers.map(({ http }) => http)).toEqual([200, 200]);
    }
  });

  test('a cancel at the same moment: one of them is refused', async () => {
    for (let round = 0; round < 5; round += 1) {
      await prisma().job.deleteMany();
      const report = await createReport(app(), ana.user.id);
      const [accept, cancel] = await Promise.all([
        send(dragan, `${report.id}/accept`),
        send(ana, `${report.id}/cancel`),
      ]);

      if (accept.http === 200) {
        expect(cancel).toEqual({ http: 409, code: 'REPORT_NOT_WAITING' });
        expect(await statuses(report)).toEqual(['accepted']);
      } else {
        expect(accept).toEqual(CHANGED);
        expect(cancel.http).toBe(200);
        expect(await statuses(report)).toEqual(['cancelled']);
      }
    }
  });

  test('an edit at the same moment is refused, or the janitor gets the edited report', async () => {
    for (let round = 0; round < 5; round += 1) {
      await prisma().job.deleteMany();
      const { id } = await createReport(app(), ana.user.id);
      const [accept, edit] = await Promise.all([
        send(dragan, `${id}/accept`),
        app().patch(`/reports/${id}`, { title: 'Broken tap' }, ana.headers),
      ]);

      expect(accept.http).toBe(200);
      expect([200, 409]).toContain(edit.status);
      const title = edit.status === 200 ? 'Broken tap' : REPORT.title;
      expect(await get(dragan, id)).toMatchObject({ title, status: 'accepted' });
      expect(accept.title).toBe(title);
    }
  });

  test('a deactivated janitor is logged out', async () => {
    const { id } = await createReport(app(), ana.user.id);
    const nada = await createCaller(app(), 'janitor_supervisor');
    await app().post(`/accounts/${dragan.user.id}/deactivate`, {}, nada.headers);

    expect(await send(dragan, `${id}/accept`)).toEqual({ http: 401, code: 'NOT_LOGGED_IN' });
  });
});

describe('switching', () => {
  test('the active job is paused with an explanation', async () => {
    const petar = await createCaller(app(), 'porter');
    const first = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress', {
      title: 'First',
    });
    const second = await createJob(app(), petar.user.id, dragan.user.id, 'paused', {
      title: 'Second',
    });

    const report = await send(dragan, `${second.id}/start`, { comment: 'The part is here' });

    expect(report).toMatchObject({ http: 200, status: 'in_progress' });
    expect(report.events).toMatchObject([
      { type: 'job_resumed', fromStatus: 'paused', comment: 'The part is here' },
    ]);
    expect(await get(ana, first.id)).toMatchObject({
      status: 'paused',
      events: [
        {
          type: 'job_paused',
          fromStatus: 'in_progress',
          toStatus: 'paused',
          pauseReason: 'other_job',
          comment: null,
        },
      ],
    });
    expect(await announced(ana)).toEqual(['First: paused']);
    expect(await announced(petar)).toEqual(['Second: in_progress']);

    await send(dragan, `${first.id}/start`);
    expect(await statuses(first, second)).toEqual(['in_progress', 'paused']);
  });

  test('a job that was paused before it started is started, not continued', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'accepted');
    const other = await createJob(app(), ana.user.id, dragan.user.id, 'paused');
    await send(dragan, `${other.id}/start`);

    expect(types(await send(dragan, `${id}/start`))).toEqual(['job_paused', 'job_started']);
  });

  test('two switches at the same moment leave one active job', async () => {
    const jobs = [
      await createJob(app(), ana.user.id, dragan.user.id, 'in_progress'),
      await createJob(app(), ana.user.id, dragan.user.id, 'paused'),
      await createJob(app(), ana.user.id, dragan.user.id, 'paused'),
    ];

    const answers = await Promise.all(jobs.slice(1).map(({ id }) => send(dragan, `${id}/start`)));

    expect(answers.map(({ http }) => http)).toEqual([200, 200]);
    expect((await statuses(...jobs)).sort()).toEqual(['in_progress', 'paused', 'paused']);
  });

  test('finishing does not continue another job', async () => {
    const active = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
    const paused = await createJob(app(), ana.user.id, dragan.user.id, 'paused');
    await send(dragan, `${active.id}/finish`);

    expect(await statuses(active, paused)).toEqual(['finished', 'paused']);
  });
});

describe('the estimate', () => {
  test('a change is in the history, and the same value again is not', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'paused');
    await estimate(dragan, id, { value: 1, unit: 'days' });
    await estimate(dragan, id, { value: 1, unit: 'days', comment: 'Same' });
    const report = await estimate(dragan, id, { value: 24, unit: 'hours', comment: 'Exactly' });

    expect(report).toMatchObject({ status: 'paused', estimate: { value: 24, unit: 'hours' } });
    expect(report.events).toMatchObject([
      { estimate: { value: 1, unit: 'days' }, comment: null },
      { estimate: { value: 24, unit: 'hours' }, comment: 'Exactly' },
    ]);
    expect(await announced(ana)).toEqual([]);
  });

  test('a value that is not valid is refused', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'accepted');

    expect(await estimate(dragan, id, { value: 0, unit: 'weeks' })).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [
        { field: 'value', code: 'OUT_OF_RANGE' },
        { field: 'unit', code: 'INVALID_VALUE' },
      ],
    });
  });
});

describe('lists of a janitor', () => {
  const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

  test('current jobs start with the active one, and then the oldest', async () => {
    const create = (title: string, status: 'paused' | 'in_progress' | 'finished', hours: number) =>
      createJob(app(), ana.user.id, dragan.user.id, status, { title, createdAt: ago(hours) });
    await create('new', 'paused', 1);
    await create('old', 'paused', 9);
    await create('active', 'in_progress', 2);
    await create('finished', 'finished', 3);
    await createJob(app(), ana.user.id, mira.user.id, 'paused', { title: 'of Mira' });
    await createReport(app(), ana.user.id, { title: 'waiting' });

    expect(await titles(dragan, 'view=current')).toEqual(['active', 'old', 'new']);
    expect(await titles(dragan, 'view=waiting')).toEqual(['waiting']);
    expect(await titles(dragan, 'view=earlier')).toEqual(['finished']);
  });

  test('earlier jobs are shown once, and the last ended is first', async () => {
    const job = (janitor: Caller, ended: number | null) => ({
      janitorId: janitor.user.id,
      createdAt: ago(20),
      endedAt: ended === null ? null : ago(ended),
    });
    const create = (title: string, ...jobs: ReturnType<typeof job>[]) =>
      createReport(app(), ana.user.id, { title, status: 'paused', jobs: { create: jobs } });
    await create('a', job(dragan, 5), job(mira, null));
    await create('b', job(dragan, 9), job(mira, 8), job(dragan, 1));
    await create('c', job(dragan, 3));
    await create('back again', job(dragan, 2), job(dragan, null));
    await create('of Mira', job(mira, 1));

    expect(await titles(dragan, 'view=earlier')).toEqual(['b', 'c', 'a']);
    expect(await titles(dragan, 'view=earlier&page=2&pageSize=2')).toEqual(['a']);
    expect(await titles(dragan, 'view=current')).toEqual(['back again']);
    const answer = await app().request('/reports?view=earlier&pageSize=1', dragan);
    expect(await answer.json()).toMatchObject({ total: 3 });
  });

  test('a janitor can still open an earlier job, but takes no step', async () => {
    const { id } = await createReport(app(), ana.user.id, {
      status: 'in_progress',
      jobs: {
        create: [
          { janitorId: dragan.user.id, createdAt: ago(5), endedAt: ago(4) },
          { janitorId: mira.user.id, createdAt: ago(4) },
        ],
      },
    });

    expect(await get(dragan, id)).toMatchObject({ janitor: { id: mira.user.id }, actions: [] });
    expect(await send(dragan, `${id}/finish`)).toEqual(CHANGED);
  });

  test('nobody else has these views', async () => {
    for (const view of ['current', 'earlier']) {
      const answer = await app().request(`/reports?view=${view}`, ana);
      expect(answer.status).toBe(403);
    }
  });
});

describe('the database', () => {
  test('refuses a second current job on a report', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'accepted');
    const data = { maintenanceReportId: id, janitorId: mira.user.id, createdAt: new Date() };

    await expect(prisma().job.create({ data })).rejects.toThrow('Unique constraint');
    await prisma().job.create({ data: { ...data, endedAt: new Date() } });
  });

  test('refuses an estimate without a unit', async () => {
    const report = await createReport(app(), ana.user.id);
    const user = await createUser(app(), { role: 'janitor' });
    const data = { maintenanceReportId: report.id, janitorId: user.id, createdAt: new Date() };

    await expect(prisma().job.create({ data: { ...data, estimateValue: 2 } })).rejects.toThrow(
      'Job_estimate_check',
    );
    await expect(prisma().job.create({ data: { ...data, estimateUnit: 'hours' } })).rejects.toThrow(
      'Job_estimate_check',
    );
  });
});
