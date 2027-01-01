import {
  REPORT_STATUSES,
  ROLES,
  type ReportAction,
  type ReportDetails,
  type ReportList,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createReport, REPORT } from './support/reports.js';

type Caller = Awaited<ReturnType<typeof createCaller>>;
type Answer = Awaited<ReturnType<typeof get>>;

const app = useTestApp();

let ana: Caller; // the reporter
let nada: Caller; // the supervisor
beforeEach(async () => {
  ana = await createCaller(app(), 'student');
  nada = await createCaller(app(), 'janitor_supervisor');
});

const list = async ({ headers }: Pick<Caller, 'headers'>, query: string) =>
  readAnswer<ReportList & { code?: string }>(await app().request(`/reports?${query}`, { headers }));

const titles = async (caller: Caller, query: string) =>
  (await list(caller, query)).items.map(({ title }) => title);

const get = async ({ headers }: Pick<Caller, 'headers'>, id: string) =>
  readAnswer<ReportDetails & { code?: string }>(await app().request(`/reports/${id}`, { headers }));

const send = async ({ headers }: Pick<Caller, 'headers'>, path: string, data: object = {}) =>
  readAnswer<ReportDetails & { code?: string }>(await app().post(`/reports${path}`, data, headers));

const edit = async ({ headers }: Pick<Caller, 'headers'>, id: string, data: object) =>
  readAnswer<ReportDetails & { code?: string }>(await app().patch(`/reports/${id}`, data, headers));

const types = (report: Answer) => report.events.map(({ type }) => type);

/** A valid request for every action here. Those of the janitor are tested with the jobs. */
const ACTIONS: Partial<Record<ReportAction, (caller: Caller, id: string) => Promise<Answer>>> = {
  edit: (caller, id) => edit(caller, id, { title: 'New title' }),
  cancel: (caller, id) => send(caller, `/${id}/cancel`),
  change_severity: (caller, id) => send(caller, `/${id}/severity`, { severity: 'critical' }),
  change_category: (caller, id) => send(caller, `/${id}/category`, { category: 'other' }),
};

describe('creating', () => {
  test('a new report is waiting and has a history', async () => {
    const report = await send(ana, '', { ...REPORT, title: ' Leaking tap ', status: 'finished' });

    const name = { firstName: ana.user.firstName, lastName: ana.user.lastName };
    expect(report).toMatchObject({
      ...REPORT,
      http: 201,
      status: 'waiting',
      reporter: name,
      janitor: null,
      estimate: null,
      actions: ['edit', 'cancel'],
    });
    expect(report.events).toMatchObject([{ type: 'report_created', actor: name, comment: null }]);
    expect(await get(ana, report.id)).toEqual({ ...report, http: 200 });
  });

  test.each(ROLES)('%s can create a report', async (role) => {
    const caller = await createCaller(app(), role);

    expect(await send(caller, '', REPORT)).toMatchObject({ http: 201, status: 'waiting' });
  });

  test('values that are not valid are refused', async () => {
    expect(await send(ana, '', { ...REPORT, title: '', category: 'roof' })).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [
        { field: 'category', code: 'INVALID_VALUE' },
        { field: 'title', code: 'REQUIRED' },
      ],
    });
  });

  test('a user can create 30 reports in 24 hours', async () => {
    const yesterday = new Date(Date.now() - 25 * 60 * 60_000);
    await createReport(app(), ana.user.id, { createdAt: yesterday });
    for (let count = 0; count < 27; count += 1) {
      await createReport(app(), ana.user.id);
    }

    // Refused requests do not count, and requests at the same moment cannot pass the limit.
    expect(await send(ana, '', { ...REPORT, title: '' })).toMatchObject({ http: 400 });
    const answers = await Promise.all(Array.from({ length: 6 }, () => send(ana, '', REPORT)));
    expect(answers.map(({ http }) => http).sort()).toEqual([201, 201, 201, 429, 429, 429]);
    expect(await send(ana, '', REPORT)).toEqual({ http: 429, code: 'TOO_MANY_REPORTS' });

    expect(await send(nada, '', REPORT)).toMatchObject({ http: 201 });
    app().clock.advance({ days: 1 });
    expect(await send(ana, '', REPORT)).toMatchObject({ http: 201 });
  });
});

describe('who can open a report', () => {
  test.each(ROLES.filter((role) => role !== 'janitor_supervisor'))(
    '%s cannot open or change a report of someone else',
    async (role) => {
      const { id } = await createReport(app(), ana.user.id);
      const other = await createCaller(app(), role);
      const notFound = { http: 404, code: 'NOT_FOUND' };
      const forbidden = { http: 403, code: 'FORBIDDEN' };

      expect(await get(other, id)).toEqual(notFound);
      expect(await ACTIONS.edit?.(other, id)).toEqual(notFound);
      expect(await ACTIONS.cancel?.(other, id)).toEqual(notFound);
      expect(await ACTIONS.change_severity?.(other, id)).toEqual(forbidden);
      expect(await ACTIONS.change_category?.(other, id)).toEqual(forbidden);
      expect(await titles(other, 'view=own')).toEqual([]);
      expect(await list(other, 'view=all')).toEqual(forbidden);
      expect(await list(other, 'view=waiting')).toMatchObject(
        role === 'janitor' ? { http: 200, total: 0 } : forbidden,
      );
      expect(await get(ana, id)).toMatchObject({ ...REPORT, status: 'waiting', events: [] });
    },
  );

  test('a janitor sees waiting reports of their specializations', async () => {
    const dragan = await createJanitor(app(), ['plumbing', 'heating']);
    const tap = await createReport(app(), ana.user.id);
    const lamp = await createReport(app(), ana.user.id, { category: 'electrical' });
    const done = await createReport(app(), ana.user.id, { status: 'finished' });
    const own = await createReport(app(), dragan.user.id, { category: 'other', title: 'Own' });

    expect((await list(dragan, 'view=waiting')).items.map(({ id }) => id)).toEqual([tap.id]);
    expect(await get(dragan, tap.id)).toMatchObject({ http: 200, actions: ['accept'] });
    expect(await get(dragan, own.id)).toMatchObject({ http: 200, actions: ['edit', 'cancel'] });
    for (const { id } of [lamp, done]) {
      expect(await get(dragan, id)).toEqual({ http: 404, code: 'NOT_FOUND' });
    }
    // They can open it, but only the reporter can change it.
    expect(await edit(dragan, tap.id, { title: 'x' })).toEqual({ http: 403, code: 'FORBIDDEN' });
    expect(await send(dragan, `/${tap.id}/cancel`)).toEqual({ http: 403, code: 'FORBIDDEN' });
  });

  test('the supervisor sees everything, but cannot edit or cancel for the reporter', async () => {
    const { id } = await createReport(app(), ana.user.id);

    expect(await get(nada, id)).toMatchObject({
      actions: ['change_severity', 'change_category', 'assign'],
    });
    expect(await ACTIONS.edit?.(nada, id)).toEqual({ http: 403, code: 'FORBIDDEN' });
    expect(await ACTIONS.cancel?.(nada, id)).toEqual({ http: 403, code: 'FORBIDDEN' });
  });

  test('a visitor cannot use any of it', async () => {
    const { id } = await createReport(app(), ana.user.id);

    for (const answer of [
      await app().request('/reports?view=own'),
      await app().request(`/reports/${id}`),
      await app().post('/reports', REPORT),
      await app().patch(`/reports/${id}`, { title: 'x' }),
      await app().post(`/reports/${id}/cancel`),
    ]) {
      expect(answer.status).toBe(401);
    }
  });

  test('an id that does not exist is not found', async () => {
    for (const id of ['tap', '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e']) {
      expect(await get(nada, id)).toEqual({ http: 404, code: 'NOT_FOUND' });
      expect(await ACTIONS.change_severity?.(nada, id)).toEqual({ http: 404, code: 'NOT_FOUND' });
    }
  });

  test('no answer has an email', async () => {
    const dragan = await createJanitor(app(), ['plumbing']);
    const { id } = await send(ana, '', REPORT);
    await send(nada, `/${id}/severity`, { severity: 'high' });

    const answers = [
      await get(nada, id),
      await get(dragan, id),
      await list(nada, 'view=all'),
      await list(dragan, 'view=waiting'),
    ];
    expect(JSON.stringify(answers)).toContain(ana.user.lastName);
    expect(JSON.stringify(answers)).not.toContain('@');
  });

  test('the reports of a deactivated user stay', async () => {
    const { id } = await createReport(app(), ana.user.id);
    const manager = await createCaller(app(), 'dorm_manager');
    await app().post(`/accounts/${ana.user.id}/deactivate`, {}, manager.headers);

    expect(await get(nada, id)).toMatchObject({ http: 200, status: 'waiting' });
    expect(await titles(nada, 'view=all')).toEqual([REPORT.title]);
  });
});

describe('lists', () => {
  const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

  test('waiting reports start with the most severe, and then the oldest', async () => {
    const dragan = await createJanitor(app(), ['plumbing']);
    for (const [title, severity, hours] of [
      ['low', 'low', 9],
      ['new high', 'high', 1],
      ['old high', 'high', 5],
      ['critical', 'critical', 0],
      ['medium', 'medium', 3],
    ] as const) {
      await createReport(app(), ana.user.id, { title, severity, createdAt: ago(hours) });
    }

    expect(await titles(dragan, 'view=waiting')).toEqual([
      'critical',
      'old high',
      'new high',
      'medium',
      'low',
    ]);
    expect(await titles(ana, 'view=own')).toEqual([
      'critical',
      'new high',
      'medium',
      'old high',
      'low',
    ]);
  });

  test('the supervisor can filter all reports', async () => {
    await createReport(app(), ana.user.id, { title: 'a', createdAt: ago(3) });
    await createReport(app(), nada.user.id, {
      title: 'b',
      status: 'in_progress',
      severity: 'high',
      createdAt: ago(2),
    });
    await createReport(app(), ana.user.id, {
      title: 'c',
      status: 'finished',
      category: 'other',
      severity: 'high',
      createdAt: ago(1),
    });

    expect(await titles(nada, 'view=all')).toEqual(['c', 'b', 'a']);
    expect(await titles(nada, 'view=all&status=waiting,in_progress')).toEqual(['b', 'a']);
    expect(await titles(nada, 'view=all&severity=high')).toEqual(['c', 'b']);
    expect(await titles(nada, 'view=all&severity=high&category=other')).toEqual(['c']);
    // Other views do not use filters.
    expect(await titles(nada, 'view=own&status=finished')).toEqual(['b']);
  });

  test('a list has pages', async () => {
    for (const [index, title] of ['a', 'b', 'c'].entries()) {
      await createReport(app(), ana.user.id, { title, createdAt: ago(index) });
    }

    const page = await list(ana, 'view=own&page=2&pageSize=2');
    expect(page).toMatchObject({ total: 3, items: [{ title: 'c' }] });
    expect(page.items[0]).not.toHaveProperty('description');
  });

  test('a view is required', async () => {
    expect(await list(ana, '')).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field: 'view', code: 'REQUIRED' }],
    });
  });
});

describe('changing', () => {
  // Many requests one after the other, so it needs more time on a slow computer.
  test(
    'exactly the listed actions are accepted, in every status',
    { timeout: 20_000 },
    async () => {
      // Everyone here can open the report: the reporter, who is also a supervisor, another
      // supervisor, and a janitor while it is waiting.
      const callers = [ana, nada, await createJanitor(app(), ['plumbing', 'other'])];

      for (const status of REPORT_STATUSES) {
        for (const caller of callers) {
          for (const [action, run] of Object.entries(ACTIONS)) {
            const { id } = await createReport(app(), ana.user.id, { status });
            const before = await get(caller, id);
            const { http } = await run(caller, id);

            const listed = before.http === 200 && before.actions.includes(action as ReportAction);
            expect([status, caller.user.role, action, http === 200]).toEqual([
              status,
              caller.user.role,
              action,
              listed,
            ]);
          }
        }
      }
    },
  );

  test('an edit is one step in the history', async () => {
    const { id } = await send(ana, '', REPORT);

    const report = await edit(ana, id, { title: 'Broken tap', severity: 'high' });

    expect(report).toMatchObject({ http: 200, title: 'Broken tap', location: REPORT.location });
    expect(types(report)).toEqual(['report_created', 'report_updated']);
    expect(report.events[1]).toMatchObject({
      fromSeverity: 'medium',
      toSeverity: 'high',
      fromCategory: null,
      toCategory: null,
    });
  });

  test('an edit without a change is not in the history', async () => {
    const { id } = await send(ana, '', REPORT);

    for (const data of [{}, REPORT, { title: ` ${REPORT.title} ` }]) {
      expect(types(await edit(ana, id, data))).toEqual(['report_created']);
    }
  });

  test('an edit keeps what the supervisor has changed in the meantime', async () => {
    const { id } = await send(ana, '', REPORT);
    await send(nada, `/${id}/severity`, { severity: 'critical' });

    expect(await edit(ana, id, { title: 'Broken tap' })).toMatchObject({
      title: 'Broken tap',
      severity: 'critical',
    });
  });

  test('a cancelled report keeps the comment and cannot be changed', async () => {
    const { id } = await send(ana, '', REPORT);

    const report = await send(ana, `/${id}/cancel`, { comment: ' Works again ' });

    expect(report).toMatchObject({ http: 200, status: 'cancelled', actions: [] });
    expect(report.events.at(-1)).toMatchObject({
      type: 'report_cancelled',
      fromStatus: 'waiting',
      toStatus: 'cancelled',
      comment: 'Works again',
    });
    const refused = { http: 409, code: 'REPORT_NOT_WAITING' };
    expect(await send(ana, `/${id}/cancel`)).toEqual(refused);
    expect(await edit(ana, id, { title: 'x' })).toEqual(refused);
    expect(await ACTIONS.change_severity?.(nada, id)).toEqual({
      http: 409,
      code: 'REPORT_CHANGED',
    });
  });

  test('the supervisor changes the severity and category with a comment', async () => {
    const { id } = await send(ana, '', REPORT);

    await send(nada, `/${id}/severity`, { severity: 'high', comment: 'Water on the floor' });
    const report = await send(nada, `/${id}/category`, { category: 'heating' });

    expect(report).toMatchObject({ severity: 'high', category: 'heating', status: 'waiting' });
    expect(report.events.slice(1)).toMatchObject([
      {
        type: 'severity_change',
        fromSeverity: 'medium',
        toSeverity: 'high',
        comment: 'Water on the floor',
      },
      { type: 'category_change', fromCategory: 'plumbing', toCategory: 'heating', comment: null },
    ]);
    // The reporter sees everything.
    expect((await get(ana, id)).events).toEqual(report.events);
  });

  test('the current value again changes nothing, but not on a closed report', async () => {
    const { id } = await send(ana, '', REPORT);
    const same = { severity: REPORT.severity, comment: 'Same' };

    expect(types(await send(nada, `/${id}/severity`, same))).toEqual(['report_created']);
    expect(types(await send(nada, `/${id}/category`, { category: REPORT.category }))).toEqual([
      'report_created',
    ]);

    await send(ana, `/${id}/cancel`);
    expect(await send(nada, `/${id}/severity`, same)).toEqual({
      http: 409,
      code: 'REPORT_CHANGED',
    });
  });

  test('two cancels at the same moment are one step in the history', async () => {
    const { id } = await send(ana, '', REPORT);

    const answers = await Promise.all([
      send(ana, `/${id}/cancel`),
      send(ana, `/${id}/cancel`),
      send(ana, `/${id}/cancel`),
    ]);

    expect(answers.map(({ http }) => http).sort()).toEqual([200, 409, 409]);
    expect(types(await get(ana, id))).toEqual(['report_created', 'report_cancelled']);
  });

  test('a comment that is too long is refused', async () => {
    const { id } = await createReport(app(), ana.user.id);

    expect(await send(ana, `/${id}/cancel`, { comment: 'a'.repeat(501) })).toMatchObject({
      http: 400,
      details: [{ field: 'comment', code: 'TOO_LONG' }],
    });
    expect(await get(ana, id)).toMatchObject({ status: 'waiting' });
  });
});

test('the history is deleted together with a report', async () => {
  const prisma = app().nest.get(PrismaService);
  const user = await createUser(app());
  const report = await createReport(app(), user.id, {
    events: { create: { actorId: user.id, eventType: 'report_created', at: new Date() } },
  });

  await prisma.maintenanceReport.delete({ where: { id: report.id } });

  expect(await prisma.maintenanceReportEvent.count()).toBe(0);
});
