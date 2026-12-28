import type { Prisma } from '../generated/prisma/client.js';

/**
 * Locks reports until the end of the transaction. Everything that changes a report starts with
 * this, and only then reads its state.
 *
 * The reports are locked in order of id, so two requests for the same reports cannot wait for each
 * other forever. A request that also locks accounts must lock them first.
 */
export async function lockReports(tx: Prisma.TransactionClient, ids: string[]): Promise<void> {
  await tx.$queryRaw`
    SELECT 1 FROM "MaintenanceReport" WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
}
