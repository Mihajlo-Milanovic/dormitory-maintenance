import {
  CLOSED_STATUSES,
  REPORT_ACTIONS,
  REPORT_STATUSES,
  type ErrorCode,
  type ReportAction,
  type ReportStatus,
} from '@dormitory/shared';
import { AppError } from '../common/app-error.js';
import type { MaintenanceReport, User } from '../generated/prisma/client.js';

type Caller = Pick<User, 'id' | 'role'>;
type ReportState = Pick<MaintenanceReport, 'reporterId' | 'status'>;

interface Rule {
  who: (user: Caller, report: ReportState) => boolean;
  when: readonly ReportStatus[];
  /** The answer when the status does not allow the action. */
  otherwise: ErrorCode;
}

const isReporter: Rule['who'] = (user, report) => report.reporterId === user.id;
const isSupervisor: Rule['who'] = (user) => user.role === 'janitor_supervisor';
const OPEN = REPORT_STATUSES.filter((status) => !CLOSED_STATUSES.includes(status));

/** Actions that are not here yet are never allowed. */
const RULES: Partial<Record<ReportAction, Rule>> = {
  edit: { who: isReporter, when: ['waiting'], otherwise: 'REPORT_NOT_WAITING' },
  cancel: { who: isReporter, when: ['waiting'], otherwise: 'REPORT_NOT_WAITING' },
  change_severity: { who: isSupervisor, when: OPEN, otherwise: 'REPORT_CHANGED' },
  change_category: { who: isSupervisor, when: OPEN, otherwise: 'REPORT_CHANGED' },
};

/** What a user can do with a report now. The page shows a button for each. */
export function actionsFor(user: Caller, report: ReportState): ReportAction[] {
  return REPORT_ACTIONS.filter((action) => {
    const rule = RULES[action];
    return rule?.who(user, report) && rule.when.includes(report.status);
  });
}

/** Refuses an action that `actionsFor` does not list, and says why. */
export function requireAction(user: Caller, report: ReportState, action: ReportAction): void {
  const rule = RULES[action];
  if (!rule?.who(user, report)) {
    throw new AppError('FORBIDDEN');
  }
  if (!rule.when.includes(report.status)) {
    throw new AppError(rule.otherwise);
  }
}
