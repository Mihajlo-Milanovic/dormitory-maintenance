import { REPORT_ACTIONS, REPORT_STATUSES } from '@dormitory/shared';
import { expect, test } from 'vitest';
import { actionsFor, requireAction } from './report-actions.js';

const ana = { id: 'ana', role: 'student' } as const;
const nada = { id: 'nada', role: 'janitor_supervisor' } as const;
const dragan = { id: 'dragan', role: 'janitor' } as const;
const report = (status: (typeof REPORT_STATUSES)[number]) => ({ reporterId: 'ana', status });

test('the reporter can edit and cancel only a waiting report', () => {
  expect(actionsFor(ana, report('waiting'))).toEqual(['edit', 'cancel']);
  for (const status of REPORT_STATUSES.slice(1)) {
    expect(actionsFor(ana, report(status))).toEqual([]);
    expect(() => requireAction(ana, report(status), 'edit')).toThrow('REPORT_NOT_WAITING');
  }
});

test('the supervisor can change the severity and category until the end', () => {
  for (const status of REPORT_STATUSES.slice(0, 5)) {
    expect(actionsFor(nada, report(status))).toEqual(['change_severity', 'change_category']);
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
  ]);
});

test('an action of someone else is forbidden in every status', () => {
  for (const status of REPORT_STATUSES) {
    expect(actionsFor(dragan, report(status))).toEqual([]);
    expect(() => requireAction(dragan, report(status), 'cancel')).toThrow('FORBIDDEN');
    expect(() => requireAction(ana, report(status), 'change_severity')).toThrow('FORBIDDEN');
  }
});

test('an action is allowed exactly when it is listed', () => {
  for (const user of [ana, nada, dragan]) {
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
