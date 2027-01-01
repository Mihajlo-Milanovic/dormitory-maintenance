import type {
  NotificationList,
  ReportDetails,
  SupplyRequestInList,
  SupplyRequestList,
  SupplyStatus,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createJob, createReport, createSupplyRequest } from './support/reports.js';

type Caller = Awaited<ReturnType<typeof createCaller>>;
type Answer<Body> = Body & { http: number; code?: string };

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

const SUPPLIES = {
  items: [
    { name: 'Washer', quantity: 2, unit: null },
    { name: 'Pipe', quantity: 1.5, unit: 'm' },
  ],
  note: 'The blue one',
};

const onReport = async ({ headers }: Caller, path: string, data: object = {}) =>
  readAnswer<ReportDetails>(await app().post(`/reports/${path}`, data, headers)) as Promise<
    Answer<ReportDetails>
  >;
const ask = (caller: Caller, id: string, data: object = SUPPLIES) =>
  onReport(caller, `${id}/supply-requests`, data);

const step = async (id: string, name: string, data: object = {}, { headers }: Caller = nada) =>
  readAnswer<SupplyRequestInList>(
    await app().post(`/supply-requests/${id}/${name}`, data, headers),
  ) as Promise<Answer<SupplyRequestInList>>;
const order = (id: string, expectedAt = '2027-02-01') => step(id, 'order', { expectedAt });
const reject = (id: string, reason = 'Too expensive') => step(id, 'reject', { reason });

const get = async ({ headers }: Caller, id: string) =>
  readAnswer<ReportDetails>(await app().request(`/reports/${id}`, { headers }));

/** What a user was notified about, the oldest first. */
const news = async ({ headers }: Caller) => {
  const answer = await app().request('/notifications', { headers });
  const { items } = (await answer.json()) as NotificationList;
  return items
    .map(({ type, payload }) =>
      [
        type,
        'status' in payload ? payload.status : '',
        'expectedAt' in payload ? (payload.expectedAt ?? '') : '',
      ]
        .join(' ')
        .trim(),
    )
    .reverse();
};

/** A report on which Dragan has a job and waits for supplies. */
async function waitingReport(status: SupplyStatus = 'requested') {
  const report = await createJob(app(), ana.user.id, dragan.user.id, 'waiting_for_supplies');
  const request = await createSupplyRequest(app(), report.id, dragan.user.id, {
    status,
    expectedAt: status === 'ordered' ? new Date('2027-02-01') : null,
  });
  return { id: report.id, request: request.id };
}

const CHANGED = { http: 409, code: 'REPORT_CHANGED' };
const OPEN = { http: 409, code: 'SUPPLIES_OPEN' };

test('a repair waits for supplies until they are delivered', async () => {
  const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');

  const asked = await ask(dragan, id);
  const dragansName = { firstName: 'Dragan', lastName: 'Domarić' };
  expect(asked).toMatchObject({
    http: 200,
    status: 'waiting_for_supplies',
    actions: ['estimate'],
    supplyRequests: [
      {
        status: 'requested',
        note: 'The blue one',
        expectedAt: null,
        rejectionReason: null,
        janitor: dragansName,
        items: [SUPPLIES.items[1], SUPPLIES.items[0]], // by name
      },
    ],
    events: [{ type: 'supply_requested', supplyStatus: 'requested' }],
  });
  const request = asked.supplyRequests[0]?.id ?? '';
  expect(await onReport(dragan, `${id}/start`)).toMatchObject(OPEN);

  expect(await order(request)).toMatchObject({
    http: 200,
    status: 'ordered',
    expectedAt: '2027-02-01',
    report: { id, title: 'Leaking tap', status: 'waiting_for_supplies' },
  });
  expect(await order(request, '2027-02-03')).toMatchObject({ expectedAt: '2027-02-03' });
  expect(await order(request, '2027-02-03')).toMatchObject({ http: 200 }); // nothing is new
  expect(await onReport(dragan, `${id}/start`)).toMatchObject(OPEN);
  expect(await step(request, 'deliver')).toMatchObject({ http: 200, status: 'delivered' });

  // The janitor continues the job themselves.
  expect(await get(dragan, id)).toMatchObject({
    status: 'waiting_for_supplies',
    actions: ['start', 'estimate'],
  });
  expect(await onReport(dragan, `${id}/start`)).toMatchObject({ http: 200, status: 'in_progress' });
  const seen = await get(ana, id);
  expect(
    seen.events.map(({ type, supplyStatus, expectedAt }) => [type, supplyStatus, expectedAt]),
  ).toEqual([
    ['supply_requested', 'requested', null],
    ['supply_updated', 'ordered', '2027-02-01'],
    ['supply_updated', 'ordered', '2027-02-03'],
    ['supply_updated', 'delivered', null],
    ['job_resumed', null, null],
  ]);
  expect(JSON.stringify(seen)).not.toContain('@');

  expect(await news(nada)).toEqual(['supplies_requested']);
  expect(await news(dragan)).toEqual([
    'supplies_updated ordered 2027-02-01',
    'supplies_updated ordered 2027-02-03',
    'supplies_updated delivered',
  ]);
  expect(await news(ana)).toEqual([
    'report_status_changed waiting_for_supplies',
    'report_status_changed in_progress',
  ]);

  // Something else is missing.
  expect((await ask(dragan, id)).supplyRequests.map(({ status }) => status)).toEqual([
    'requested',
    'delivered',
  ]);
});

test.each(['requested', 'ordered'] as const)(
  'after a request that is %s is rejected, the job can continue',
  async (status) => {
    const { id, request } = await waitingReport(status);

    expect(await reject(request, ' Too expensive ')).toMatchObject({
      http: 200,
      status: 'rejected',
      rejectionReason: 'Too expensive',
    });
    expect(await news(dragan)).toEqual(['supplies_updated rejected']);
    expect(await onReport(dragan, `${id}/start`)).toMatchObject({ http: 200 });
  },
);

test('the list has only open requests, and those that are not ordered yet are first', async () => {
  const ordered = await waitingReport('ordered');
  const older = await waitingReport();
  const newer = await waitingReport();
  await waitingReport('delivered');
  await waitingReport('rejected');
  const ids = [older, newer, ordered].map(({ request }) => request);
  for (const [index, id] of [ordered.request, older.request, newer.request].entries()) {
    await prisma().supplyRequest.update({
      where: { id },
      data: { createdAt: new Date(Date.UTC(2027, 0, index + 1)) },
    });
  }

  const list = async (query: string) =>
    readAnswer<SupplyRequestList>(
      await app().request(`/supply-requests${query}`, { headers: nada.headers }),
    );
  const all = await list('');
  expect(all.items.map(({ id }) => id)).toEqual(ids);
  const second = await list('?page=2&pageSize=2');
  expect(second).toMatchObject({ total: 3, items: [{ id: ordered.request }] });
  expect(await list('?page=0')).toMatchObject({ http: 400 });
});

describe('refused', () => {
  test.each(['accepted', 'paused', 'waiting_for_supplies', 'finished'] as const)(
    'asking for supplies while the report is %s',
    async (status) => {
      const { id } = await createJob(app(), ana.user.id, dragan.user.id, status);

      expect(await ask(dragan, id)).toMatchObject(CHANGED);
      expect(await prisma().supplyRequest.count()).toBe(0);
    },
  );

  test('asking for a report of another janitor', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
    expect(await ask(mira, id)).toMatchObject({ http: 404 });

    await onReport(nada, `${id}/assign`, {
      janitorId: mira.user.id,
      currentJanitorId: dragan.user.id,
    });
    expect(await ask(dragan, id)).toMatchObject(CHANGED);
  });

  test('values that are not valid', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
    const { request } = await waitingReport();
    const details = (field: string, code: string) => ({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field, code }],
    });

    expect(await ask(dragan, id, { items: [] })).toMatchObject(details('items', 'REQUIRED'));
    const items = [...SUPPLIES.items, { name: '', quantity: 1 }];
    expect(await ask(dragan, id, { items })).toMatchObject(details('items.2.name', 'REQUIRED'));
    expect(await reject(request, ' ')).toMatchObject(details('reason', 'REQUIRED'));
    expect(await order(request, '2027-02-30')).toMatchObject(
      details('expectedAt', 'INVALID_VALUE'),
    );
  });

  test('steps that no longer fit the request', async () => {
    const requested = await waitingReport();
    expect(await step(requested.request, 'deliver')).toMatchObject(CHANGED);

    for (const status of ['delivered', 'rejected'] as const) {
      const { request } = await waitingReport(status);
      for (const answer of [
        await order(request),
        await step(request, 'deliver'),
        await reject(request),
      ]) {
        expect(answer).toMatchObject(CHANGED);
      }
    }
    expect(await order('0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e')).toMatchObject({ http: 404 });
  });

  test('everyone except the supervisor, and only janitors can ask', async () => {
    const { id, request } = await waitingReport('ordered');
    for (const caller of [ana, dragan, await createCaller(app(), 'admin')]) {
      for (const name of ['order', 'deliver', 'reject']) {
        expect((await step(request, name, {}, caller)).http).toBe(403);
      }
      const { headers } = caller;
      expect((await app().request('/supply-requests', { headers })).status).toBe(403);
    }
    expect((await ask(nada, id)).http).toBe(403);
    expect((await ask(ana, id)).http).toBe(403);
  });
});

describe('when someone else gets the job', () => {
  const assign = (id: string) =>
    onReport(nada, `${id}/assign`, {
      janitorId: mira.user.id,
      currentJanitorId: dragan.user.id,
    });

  test('the request stays, the other job is not paused, and the new janitor is told', async () => {
    const { id, request } = await waitingReport('ordered');
    const active = await createJob(app(), ana.user.id, mira.user.id, 'in_progress');

    expect(await assign(id)).toMatchObject({ http: 200, status: 'waiting_for_supplies' });
    expect(await get(mira, active.id)).toMatchObject({ status: 'in_progress', events: [] });
    await step(request, 'deliver');
    expect(await news(mira)).toEqual(['job_assigned', 'supplies_updated delivered']);
    expect(await news(dragan)).toEqual(['job_taken_away']);
    expect(await news(ana)).toEqual([]); // the status is the same
    expect(await onReport(mira, `${id}/start`)).toMatchObject({ status: 'in_progress' });
    expect(await get(mira, active.id)).toMatchObject({ status: 'paused' });
  });

  test('after the supplies are delivered, an assigned job is active', async () => {
    const { id } = await waitingReport('delivered');
    const active = await createJob(app(), ana.user.id, mira.user.id, 'in_progress');

    expect(await assign(id)).toMatchObject({ status: 'accepted' });
    expect(await get(mira, active.id)).toMatchObject({ status: 'paused' });
  });

  test('deactivating the janitor keeps the request', async () => {
    const { id } = await waitingReport('ordered');
    await app().post(`/accounts/${dragan.user.id}/deactivate`, {}, nada.headers);

    expect(await get(mira, id)).toMatchObject({
      status: 'waiting_for_supplies',
      janitor: { id: mira.user.id },
      supplyRequests: [{ status: 'ordered', janitor: { firstName: 'Dragan' } }],
    });
  });
});

describe('a returned report with an open request', () => {
  async function returnedReport(status: SupplyStatus) {
    const report = await createReport(app(), ana.user.id);
    const request = await createSupplyRequest(app(), report.id, dragan.user.id, { status });
    return { id: report.id, request: request.id };
  }

  test('waits for supplies again after it is accepted', async () => {
    const { id, request } = await returnedReport('ordered');

    expect(await onReport(mira, `${id}/accept`)).toMatchObject({
      http: 200,
      status: 'waiting_for_supplies',
      actions: ['estimate'],
    });
    // The job is not active, so another one can be accepted.
    const other = await createReport(app(), ana.user.id);
    expect(await onReport(mira, `${other.id}/accept`)).toMatchObject({ http: 200 });
    await step(request, 'deliver');
    expect(await news(mira)).toEqual(['supplies_updated delivered']);
  });

  test('loses only a request that is not ordered yet when it is cancelled', async () => {
    const requested = await returnedReport('requested');
    const ordered = await returnedReport('ordered');
    const second = await returnedReport('ordered');
    for (const { id } of [requested, ordered, second]) {
      expect(await onReport(ana, `${id}/cancel`)).toMatchObject({ status: 'cancelled' });
    }

    expect((await get(ana, requested.id)).supplyRequests).toMatchObject([
      { status: 'rejected', rejectionReason: null },
    ]);
    expect(await reject(requested.request)).toMatchObject(CHANGED);
    expect((await get(ana, ordered.id)).supplyRequests).toMatchObject([{ status: 'ordered' }]);
    expect(await step(ordered.request, 'deliver')).toMatchObject({ http: 200 });
    expect(await reject(second.request)).toMatchObject({ http: 200 });
  });
});

describe('at the same moment', () => {
  test('a report gets only one open request', async () => {
    const { id } = await createJob(app(), ana.user.id, dragan.user.id, 'in_progress');
    const answers = await Promise.all([ask(dragan, id), ask(dragan, id), ask(dragan, id)]);

    expect(answers.map(({ http }) => http).sort()).toEqual([200, 409, 409]);
    expect(await prisma().supplyRequest.count()).toBe(1);
  });

  test('whoever has the job after both steps is told about the delivery', async () => {
    for (let round = 0; round < 5; round++) {
      await prisma().notification.deleteMany();
      const { id, request } = await waitingReport('ordered');
      const [assigned, delivered] = await Promise.all([
        onReport(nada, `${id}/assign`, {
          janitorId: mira.user.id,
          currentJanitorId: dragan.user.id,
        }),
        step(request, 'deliver'),
      ]);
      expect([assigned.http, delivered.http]).toEqual([200, 200]);

      // Either Dragan hears it before losing the job, or Mira after getting it.
      const told = await prisma().notification.findMany({ where: { type: 'supplies_updated' } });
      const last = delivered.report.status;
      expect(told).toHaveLength(1);
      expect([dragan.user.id, mira.user.id]).toContain(told[0]?.userId);
      expect(['accepted', 'waiting_for_supplies']).toContain(last);
      // Keeps Mira without an active job for the next round.
      await prisma().job.updateMany({ data: { endedAt: new Date() } });
    }
  });

  test('ordering and rejecting leave one result', async () => {
    const { id, request } = await waitingReport();
    await Promise.all([order(request), reject(request)]);

    const { supplyRequests } = await get(nada, id);
    expect(supplyRequests).toMatchObject([{ status: 'rejected' }]);
  });
});

test('the database refuses a second open request, and a reason without a rejection', async () => {
  const { id, request } = await waitingReport();

  await expect(createSupplyRequest(app(), id, dragan.user.id)).rejects.toThrow();
  await expect(
    prisma().supplyRequest.update({ where: { id: request }, data: { rejectionReason: 'x' } }),
  ).rejects.toThrow();
  await expect(
    createSupplyRequest(app(), id, dragan.user.id, { status: 'delivered' }),
  ).resolves.toBeDefined();
});
