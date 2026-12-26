import { MANAGED_ROLES } from '@dormitory/shared';
import { AppError } from '../common/app-error.js';
import { lockUser } from '../common/user-lock.js';
import type { Prisma, User } from '../generated/prisma/client.js';

/** The accounts a caller can manage. Every query for accounts of others must use this filter. */
export function managedBy(caller: Pick<User, 'role'>): Prisma.UserWhereInput {
  return { role: { in: [...MANAGED_ROLES[caller.role]] } };
}

/**
 * Locks an account and returns its current state. For an account of another group the answer is the
 * same as for one that does not exist.
 */
export async function lockManaged(
  tx: Prisma.TransactionClient,
  caller: Pick<User, 'role'>,
  id: string,
): Promise<User> {
  const found = await tx.user.findFirst({
    where: { AND: [{ id }, managedBy(caller)] },
    select: { id: true },
  });
  if (!found) {
    throw new AppError('NOT_FOUND');
  }
  // The role of an account never changes, so it does not have to be checked again.
  return lockUser(tx, id);
}
