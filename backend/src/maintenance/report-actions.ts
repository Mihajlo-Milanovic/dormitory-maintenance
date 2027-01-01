import {
  CLOSED_STATUSES,
  REPORT_ACTIONS,
  REPORT_STATUSES,
  type Category,
  type ErrorCode,
  type ReportAction,
  type ReportStatus,
} from '@dormitory/shared';
import { AppError } from '../common/app-error.js';
import type { Job, MaintenanceReport, SupplyRequest, User } from '../generated/prisma/client.js';
import { hasOpenRequest, jobOf } from './report-job.js';

/** `specializations` are empty for everyone who is not a janitor. */
export type ActingUser = Pick<User, 'id' | 'role'> & { specializations: readonly Category[] };
type ReportState = Pick<MaintenanceReport, 'reporterId' | 'category' | 'status'> & {
  jobs: readonly Pick<Job, 'janitorId'>[];
  supplyRequests: readonly Pick<SupplyRequest, 'status'>[];
};

interface Rule {
  who: (user: ActingUser, report: ReportState) => boolean;
  when: readonly ReportStatus[];
  /** Only the janitor who has the job. Anyone else may have had it a moment ago. */
  ownJob?: true;
  /** Not while the supplies have not arrived. */
  needsSupplies?: true;
  /** The answer when the state of the report does not allow the action. */
  otherwise: (user: ActingUser, report: ReportState) => ErrorCode;
}

const isReporter: Rule['who'] = (user, report) => report.reporterId === user.id;
const isSupervisor: Rule['who'] = (user) => user.role === 'janitor_supervisor';
const isJanitor: Rule['who'] = (user) => user.role === 'janitor';
const canRepair: Rule['who'] = (user, report) =>
  isJanitor(user, report) && user.specializations.includes(report.category);
const hasJob: Rule['who'] = (user, report) => jobOf(report)?.janitorId === user.id;

const notWaiting = () => 'REPORT_NOT_WAITING' as const;
const changed = () => 'REPORT_CHANGED' as const;
/** Nobody has taken a cancelled report, and nobody else has the janitor's own job. */
const taken: Rule['otherwise'] = (user, report) =>
  report.status === 'cancelled' || hasJob(user, report) ? 'REPORT_CHANGED' : 'REPORT_TAKEN';

const OPEN = REPORT_STATUSES.filter((status) => !CLOSED_STATUSES.includes(status));

const RULES: Record<ReportAction, Rule> = {
  edit: { who: isReporter, when: ['waiting'], otherwise: notWaiting },
  cancel: { who: isReporter, when: ['waiting'], otherwise: notWaiting },
  change_severity: { who: isSupervisor, when: OPEN, otherwise: changed },
  change_category: { who: isSupervisor, when: OPEN, otherwise: changed },
  accept: { who: canRepair, when: ['waiting'], otherwise: taken },
  start: {
    who: isJanitor,
    when: ['accepted', 'paused', 'waiting_for_supplies'],
    ownJob: true,
    needsSupplies: true,
    otherwise: changed,
  },
  finish: { who: isJanitor, when: ['in_progress'], ownJob: true, otherwise: changed },
  estimate: { who: isJanitor, when: OPEN, ownJob: true, otherwise: changed },
  assign: { who: isSupervisor, when: OPEN, otherwise: changed },
  request_supplies: {
    who: isJanitor,
    when: ['in_progress'],
    ownJob: true,
    otherwise: changed,
  },
};

/** Why a user cannot do something with a report now, or undefined if they can. */
function refusal(
  user: ActingUser,
  report: ReportState,
  action: ReportAction,
): ErrorCode | undefined {
  const rule = RULES[action];
  if (!rule.who(user, report)) {
    return 'FORBIDDEN';
  }
  const possible = rule.when.includes(report.status) && (!rule.ownJob || hasJob(user, report));
  if (!possible) {
    return rule.otherwise(user, report);
  }
  return rule.needsSupplies && hasOpenRequest(report) ? 'SUPPLIES_OPEN' : undefined;
}

/** What a user can do with a report now. The page shows a button for each. */
export function actionsFor(user: ActingUser, report: ReportState): ReportAction[] {
  return REPORT_ACTIONS.filter((action) => !refusal(user, report, action));
}

/** Refuses an action that `actionsFor` does not list, and says why. */
export function requireAction(user: ActingUser, report: ReportState, action: ReportAction): void {
  const code = refusal(user, report, action);
  if (code) {
    throw new AppError(code);
  }
}
