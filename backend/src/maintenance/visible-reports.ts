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
      return { OR: [{ reporterId: user.id }, await waitingFor(client, user)] };
    default:
      return { reporterId: user.id };
  }
}

/** The reports a janitor can accept, so only those that match their specializations. */
export async function waitingFor(
  client: Prisma.TransactionClient,
  janitor: Pick<User, 'id'>,
): Promise<Prisma.MaintenanceReportWhereInput> {
  const specializations = await client.janitorSpecialization.findMany({
    where: { janitorId: janitor.id },
    select: { category: true },
  });
  return { status: 'waiting', category: { in: specializations.map(({ category }) => category) } };
}
