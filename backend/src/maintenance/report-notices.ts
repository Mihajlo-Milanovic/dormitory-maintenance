import type { Category } from '@dormitory/shared';
import type { MaintenanceReport, Prisma } from '../generated/prisma/client.js';
import type { NewNotification } from '../notifications/notifications.service.js';

/*
 * The only place that decides who is notified about what happens to a report. Nobody is notified
 * about something they did themselves, and deactivated users get nothing.
 */

/** The janitors who can take the report, and all supervisors. */
export async function aboutNewReport(
  tx: Prisma.TransactionClient,
  report: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  const recipients = await findUsers(tx, actorId, {
    OR: [{ role: 'janitor_supervisor' }, janitorsFor(report.category)],
  });
  return [created(report, recipients)];
}

/** The reporter follows the repair, so they are told about every new status. */
export async function aboutNewStatus(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  if (after.status === before.status) {
    return [];
  }
  const { id: reportId, title, status, reporterId } = after;
  return [
    {
      type: 'report_status_changed',
      payload: { reportId, title, status },
      recipients: await findUsers(tx, actorId, { id: reporterId }),
    },
  ];
}

/** The reporter chose the severity, so they should know that someone else has changed it. */
export async function aboutNewSeverity(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  if (after.severity === before.severity) {
    return [];
  }
  const { id: reportId, title } = after;
  return [
    {
      type: 'report_severity_changed',
      payload: { reportId, title, from: before.severity, to: after.severity },
      recipients: await findUsers(tx, actorId, { id: after.reporterId }),
    },
  ];
}

/**
 * The reporter is told about the change. For the janitors who can take the report only since then,
 * it is a new report. A reporter who is such a janitor gets only the first one.
 */
export async function aboutNewCategory(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  if (after.category === before.category) {
    return [];
  }
  const { id: reportId, title, reporterId } = after;
  const changed: NewNotification = {
    type: 'report_category_changed',
    payload: { reportId, title, from: before.category, to: after.category },
    recipients: await findUsers(tx, actorId, { id: reporterId }),
  };
  if (after.status !== 'waiting') {
    return [changed];
  }
  const janitors = await findUsers(tx, actorId, {
    ...janitorsFor(after.category),
    NOT: [janitorsFor(before.category), { id: reporterId }],
  });
  return [changed, created(after, janitors)];
}

function created(report: MaintenanceReport, recipients: string[]): NewNotification {
  const { id: reportId, title, category, severity } = report;
  return { type: 'report_created', payload: { reportId, title, category, severity }, recipients };
}

function janitorsFor(category: Category): Prisma.UserWhereInput {
  return { role: 'janitor', specializations: { some: { category } } };
}

async function findUsers(
  tx: Prisma.TransactionClient,
  actorId: string,
  where: Prisma.UserWhereInput,
): Promise<string[]> {
  const users = await tx.user.findMany({
    where: { AND: [where, { deactivatedAt: null, id: { not: actorId } }] },
    select: { id: true },
  });
  return users.map(({ id }) => id);
}
