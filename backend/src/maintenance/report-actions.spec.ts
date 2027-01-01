import { REPORT_ACTIONS, REPORT_STATUSES, type SupplyStatus } from '@dormitory/shared';
import { expect, test } from 'vitest';
import { actionsFor, requireAction } from './report-actions.js';

const ana = { id: 'ana', role: 'student', specializations: [] } as const;
const nada = { id: 'nada', role: 'janitor_supervisor', specializations: [] } as const;
const dragan = { id: 'dragan', role: 'janitor', specializations: ['plumbing'] } as const;
const mira = { id: 'mira', role: 'janitor', specializations: ['heating'] } as const;
/** Dragan has the job or has finished it. */
const report = (status: (typeof REPORT_STATUSES)[number]) => ({
  reporterId: 'ana',
  category: 'plumbing' as const,
  status,
  jobs: [{ janitorId: 'dragan' }],
  supplyRequests: [],
});

test('the reporter can edit and cancel only a waiting report', () => {
  expect(actionsFor(ana, report('waiting'))).toEqual(['edit', 'cancel']);
  for (const status of REPORT_STATUSES.slice(1)) {
    expect(actionsFor(ana, report(status))).toEqual([]);
    expect(() => requireAction(ana, report(status), 'edit')).toThrow('REPORT_NOT_WAITING');
  }
});

test('the supervisor can change the severity and category until the end', () => {
  for (const status of REPORT_STATUSES.slice(0, 5)) {
    expect(actionsFor(nada, report(status))).toEqual([
      'change_severity',
      'change_category',
      'assign',
    ]);
  }
  for (const status of ['finished', 'cancelled'] as const) {
    expect(actionsFor(nada, report(status))).toEqual([]);
    expect(() => requireAction(nada, report(status), 'change_category')).toThrow('REPORT_CHANGED');
  }
});

test('a supervisor who is also the reporter can do both', () => {
  expect(actionsFor({ ...nada, id: 'ana' }, report('waiting'))).toEqual([
    'edit',
    'cancel',
    'change_severity',
    'change_category',
    'assign',
  ]);
});

test('an action of someone else is forbidden in every status', () => {
  for (const status of REPORT_STATUSES) {
    expect(actionsFor(mira, report(status))).toEqual([]);
    expect(() => requireAction(dragan, report(status), 'cancel')).toThrow('FORBIDDEN');
    expect(() => requireAction(ana, report(status), 'change_severity')).toThrow('FORBIDDEN');
  }
});

test('the janitor who has the job takes the steps that fit its status', () => {
  const steps = Object.fromEntries(
    REPORT_STATUSES.map((status) => [status, actionsFor(dragan, report(status))]),
  );

  expect(steps).toEqual({
    waiting: ['accept'],
    accepted: ['start', 'estimate'],
    in_progress: ['finish', 'estimate', 'request_supplies'],
    paused: ['start', 'estimate'],
    waiting_for_supplies: ['start', 'estimate'],
    finished: [],
    cancelled: [],
  });
});

test('a janitor who does not have the job is told that the report has changed', () => {
  for (const status of REPORT_STATUSES) {
    for (const action of ['start', 'finish', 'estimate', 'request_supplies'] as const) {
      expect(() => requireAction(mira, report(status), action)).toThrow('REPORT_CHANGED');
      expect(() => requireAction(ana, report(status), action)).toThrow('FORBIDDEN');
    }
  }
});

test('accepting too late says why', () => {
  const late = { ...dragan, id: 'late' };

  for (const status of ['accepted', 'in_progress', 'paused', 'finished'] as const) {
    expect(() => requireAction(late, report(status), 'accept')).toThrow('REPORT_TAKEN');
    // Nobody else has taken it.
    expect(() => requireAction(dragan, report(status), 'accept')).toThrow('REPORT_CHANGED');
  }
  expect(() => requireAction(late, report('cancelled'), 'accept')).toThrow('REPORT_CHANGED');
  expect(() => requireAction(mira, report('waiting'), 'accept')).toThrow('FORBIDDEN');
});

test('an action is allowed exactly when it is listed', () => {
  for (const user of [ana, nada, dragan, mira]) {
    for (const status of REPORT_STATUSES) {
      const allowed = REPORT_ACTIONS.filter((action) => {
        try {
          requireAction(user, report(status), action);
          return true;
        } catch {
          return false;
        }
      });
      expect(allowed).toEqual(actionsFor(user, report(status)));
    }
  }
});

test('the repair continues only after the supplies arrive or are refused', () => {
  const waiting = (status: SupplyStatus) => ({
    ...report('waiting_for_supplies'),
    supplyRequests: [{ status }],
  });

  for (const status of ['requested', 'ordered'] as const) {
    expect(actionsFor(dragan, waiting(status))).toEqual(['estimate']);
    expect(() => requireAction(dragan, waiting(status), 'start')).toThrow('SUPPLIES_OPEN');
    expect(() => requireAction(mira, waiting(status), 'start')).toThrow('REPORT_CHANGED');
  }
  for (const status of ['delivered', 'rejected'] as const) {
    expect(actionsFor(dragan, waiting(status))).toEqual(['start', 'estimate']);
  }
});
