import { Prisma } from '../generated/prisma/client.js';

/** The database refused a value because another row already has it. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
