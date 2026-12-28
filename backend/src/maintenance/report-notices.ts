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

/** For the janitors who can take the report only since the change, it is a new report. */
export async function aboutNewCategory(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  if (after.status !== 'waiting' || after.category === before.category) {
    return [];
  }
  const recipients = await findUsers(tx, actorId, {
    ...janitorsFor(after.category),
    NOT: janitorsFor(before.category),
  });
  return [created(after, recipients)];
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
