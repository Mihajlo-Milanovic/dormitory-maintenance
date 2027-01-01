import type { Category } from '@dormitory/shared';
import type { Prisma, User } from '../generated/prisma/client.js';

type Caller = Pick<User, 'id' | 'role'>;

/**
 * The reports a user can open. This is the only place with this rule, and every query for reports
 * uses it.
 */
export async function visibleTo(
  client: Prisma.TransactionClient,
  user: Caller,
): Promise<Prisma.MaintenanceReportWhereInput> {
  switch (user.role) {
    case 'janitor_supervisor':
      return {};
    case 'janitor':
      return {
        OR: [
          { reporterId: user.id },
          await waitingFor(client, user),
          // Every job they have or had.
          { jobs: { some: { janitorId: user.id } } },
        ],
      };
    default:
      return { reporterId: user.id };
  }
}

/** The reports a janitor can accept, so only those that match their specializations. */
export async function waitingFor(
  client: Prisma.TransactionClient,
  janitor: Caller,
): Promise<Prisma.MaintenanceReportWhereInput> {
  return { status: 'waiting', category: { in: await specializationsOf(client, janitor) } };
}

/** The kinds of repairs a janitor takes. Nobody else has any. */
export async function specializationsOf(
  client: Prisma.TransactionClient,
  user: Caller,
): Promise<Category[]> {
  if (user.role !== 'janitor') {
    return [];
  }
  const rows = await client.janitorSpecialization.findMany({
    where: { janitorId: user.id },
    select: { category: true },
  });
  return rows.map(({ category }) => category);
}
