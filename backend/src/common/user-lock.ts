import type { Prisma, User } from '../generated/prisma/client.js';

/**
 * Locks the row of a user until the end of the transaction and returns its current state.
 *
 * Everything that changes sessions, links or the state of an account starts with this, so two
 * requests for the same account run one after the other.
 */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<User> {
  await lockUsers(tx, [userId]);
  // A separate query after the lock, so that it sees what the previous request saved.
  return tx.user.findUniqueOrThrow({ where: { id: userId } });
}

/**
 * Locks several users in order of id, so two requests for the same users cannot wait for each
 * other forever.
 *
 * `NO KEY` lets other requests save rows that belong to a locked user, such as notifications.
 * Without it, two janitors who accept each other's reports could wait for each other.
 */
export async function lockUsers(tx: Prisma.TransactionClient, ids: string[]): Promise<void> {
  await tx.$queryRaw`
    SELECT 1 FROM "User" WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR NO KEY UPDATE`;
}
