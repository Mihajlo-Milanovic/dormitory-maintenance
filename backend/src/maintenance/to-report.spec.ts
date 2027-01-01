import { expect, test } from 'vitest';
import { toReport, toReportDetails } from './to-report.js';

const at = new Date('2026-12-28T10:00:00Z');
const ana = { firstName: 'Ana', lastName: 'Ilić' };
const report = {
  id: 'tap',
  reporterId: 'ana',
  reporter: ana,
  category: 'plumbing' as const,
  title: 'Tap',
  description: 'It leaks.',
  location: 'Room 204',
  severity: 'low' as const,
  status: 'waiting' as const,
  createdAt: at,
  updatedAt: at,
  jobs: [],
  supplyRequests: [],
};
const job = {
  id: 'job',
  maintenanceReportId: 'tap',
  janitorId: 'dragan',
  janitor: { id: 'dragan', firstName: 'Dragan', lastName: 'Domarić' },
  estimateValue: 3,
  estimateUnit: 'hours' as const,
  createdAt: at,
  startedAt: null,
  endedAt: null,
};
const event = {
  id: 'event',
  maintenanceReportId: 'tap',
  actorId: 'ana',
  actor: ana,
  eventType: 'report_created' as const,
  fromStatus: null,
  toStatus: null,
  fromSeverity: null,
  toSeverity: null,
  fromCategory: null,
  toCategory: null,
  janitorId: null,
  janitor: null,
  estimateValue: null,
  estimateUnit: null,
  supplyStatus: null,
  expectedAt: null,
  pauseReason: null,
  comment: null,
  at,
};

test('a report in a list has no description and no ids of people', () => {
  expect(toReport(report)).toEqual({
    id: 'tap',
    title: 'Tap',
    category: 'plumbing',
    severity: 'low',
    status: 'waiting',
    location: 'Room 204',
    createdAt: '2026-12-28T10:00:00.000Z',
    reporter: ana,
    janitor: null,
    estimate: null,
  });
});

test('the janitor and the estimate come from the job', () => {
  const values = { janitor: job.janitor, estimate: { value: 3, unit: 'hours' } };

  expect(toReport({ ...report, status: 'finished', jobs: [job] })).toMatchObject(values);
  expect(
    toReport({ ...report, status: 'paused', jobs: [{ ...job, estimateValue: null }] }),
  ).toMatchObject({ janitor: job.janitor, estimate: null });
  // It was returned, so the earlier janitor no longer has it.
  expect(toReport({ ...report, jobs: [job] })).toMatchObject({ janitor: null, estimate: null });
});

test('the details depend on who is asking', () => {
  const details = toReportDetails(
    { id: 'ana', role: 'student', specializations: [] },
    { ...report, events: [event] },
  );

  expect(details).toMatchObject({ description: 'It leaks.', actions: ['edit', 'cancel'] });
  expect(details.events).toEqual([
    {
      id: 'event',
      type: 'report_created',
      at: '2026-12-28T10:00:00.000Z',
      comment: null,
      actor: ana,
      fromStatus: null,
      toStatus: null,
      fromSeverity: null,
      toSeverity: null,
      fromCategory: null,
      toCategory: null,
      janitor: null,
      estimate: null,
      supplyStatus: null,
      expectedAt: null,
      pauseReason: null,
    },
  ]);
  expect(
    toReportDetails({ id: 'mira', role: 'janitor', specializations: [] }, { ...report, events: [] })
      .actions,
  ).toEqual([]);
});

test('an estimate is one value, and an expected day has no time', () => {
  const events = [
    { ...event, estimateValue: 2, estimateUnit: 'days' as const },
    { ...event, expectedAt: new Date('2027-01-05T00:00:00Z') },
  ];

  expect(
    toReportDetails({ id: 'ana', role: 'student', specializations: [] }, { ...report, events })
      .events,
  ).toMatchObject([{ estimate: { value: 2, unit: 'days' } }, { expectedAt: '2027-01-05' }]);
});
