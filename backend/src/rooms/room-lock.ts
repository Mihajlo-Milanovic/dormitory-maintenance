import type { Prisma } from '../generated/prisma/client.js';

/** Counts the current occupants together with the room. */
export const WITH_OCCUPIED = {
  _count: { select: { assignments: { where: { to: null } } } },
} satisfies Prisma.RoomInclude;

export type RoomWithOccupied = Prisma.RoomGetPayload<{ include: typeof WITH_OCCUPIED }>;

/**
 * Locks rooms until the end of the transaction and returns their current state. Rooms that do not
 * exist are left out.
 *
 * Everything that takes or frees a bed or changes a room starts with this. The rooms are locked in
 * order of id, so two requests for the same rooms cannot wait for each other forever.
 */
export async function lockRooms(
  tx: Prisma.TransactionClient,
  ids: string[],
): Promise<RoomWithOccupied[]> {
  await tx.$queryRaw`SELECT 1 FROM "Room" WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
  // A separate query after the lock, so that it counts what the previous request saved.
  return tx.room.findMany({ where: { id: { in: ids } }, include: WITH_OCCUPIED });
}
