import type { Prisma, User } from '../generated/prisma/client.js';

/**
 * Locks the row of a user until the end of the transaction and returns its current state.
 *
 * Everything that changes sessions, links or the state of an account starts with this, so two
 * requests for the same account run one after the other.
 */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<User> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
  // A separate query after the lock, so that it sees what the previous request saved.
  return tx.user.findUniqueOrThrow({ where: { id: userId } });
}
