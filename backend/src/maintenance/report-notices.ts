import type { Category, SupplyStatus } from '@dormitory/shared';
import type { MaintenanceReport, Prisma } from '../generated/prisma/client.js';
import type { NewNotification } from '../notifications/notifications.service.js';
import { jobOf } from './report-job.js';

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

/**
 * The reporter follows the repair, so they are told about every new status, unless the same action
 * already tells them something else about the report.
 */
export async function aboutNewStatus(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
  alreadyTold: readonly string[] = [],
): Promise<NewNotification[]> {
  if (after.status === before.status || alreadyTold.includes(after.reporterId)) {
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

/** Someone else gave a report to a janitor, and maybe took it from another one. */
export async function aboutGivenJob(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  { janitorId, previousId }: { janitorId: string; previousId: string | null },
  actorId: string,
): Promise<NewNotification[]> {
  const payload = { reportId: after.id, title: after.title };
  const assigned = await findUsers(tx, actorId, { id: janitorId });
  const takenAway = previousId ? await findUsers(tx, actorId, { id: previousId }) : [];
  return [
    { type: 'job_assigned', payload, recipients: assigned },
    { type: 'job_taken_away', payload, recipients: takenAway },
    ...(await aboutNewStatus(tx, before, after, actorId, [...assigned, ...takenAway])),
  ];
}

/**
 * Nobody was free, so the report waits again. Whoever deactivated the janitor is also told, because
 * they could not know that.
 */
export async function aboutReturnedReport(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  const supervisors = await findUsers(tx, null, { role: 'janitor_supervisor' });
  return [
    {
      type: 'report_returned',
      payload: { reportId: after.id, title: after.title },
      recipients: supervisors,
    },
    ...(await aboutNewStatus(tx, before, after, actorId, supervisors)),
  ];
}

/** The supervisors order the supplies, and the reporter sees why the repair has stopped. */
export async function aboutRequestedSupplies(
  tx: Prisma.TransactionClient,
  before: MaintenanceReport,
  after: MaintenanceReport,
  actorId: string,
): Promise<NewNotification[]> {
  const supervisors = await findUsers(tx, actorId, { role: 'janitor_supervisor' });
  return [
    {
      type: 'supplies_requested',
      payload: { reportId: after.id, title: after.title },
      recipients: supervisors,
    },
    ...(await aboutNewStatus(tx, before, after, actorId, supervisors)),
  ];
}

/** Only the janitor who has the job now, and not the one who asked. Maybe nobody has it. */
export async function aboutSupplies(
  tx: Prisma.TransactionClient,
  report: MaintenanceReport & { jobs: readonly { janitorId: string }[] },
  news: { status: SupplyStatus; expectedAt: string | null },
  actorId: string,
): Promise<NewNotification[]> {
  const job = jobOf(report);
  if (!job) {
    return [];
  }
  return [
    {
      type: 'supplies_updated',
      payload: { reportId: report.id, title: report.title, ...news },
      recipients: await findUsers(tx, actorId, { id: job.janitorId }),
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

/** Without the one who did it, if `actorId` is given, and without deactivated users. */
async function findUsers(
  tx: Prisma.TransactionClient,
  actorId: string | null,
  where: Prisma.UserWhereInput,
): Promise<string[]> {
  const users = await tx.user.findMany({
    where: { AND: [where, { deactivatedAt: null, ...(actorId && { id: { not: actorId } }) }] },
    select: { id: true },
  });
  return users.map(({ id }) => id);
}
