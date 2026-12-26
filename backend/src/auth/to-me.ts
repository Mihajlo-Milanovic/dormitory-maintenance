import type { Me } from '@dormitory/shared';
import type { User } from '../generated/prisma/client.js';

/** Only what the user may see. The row in the database also has the password hash. */
export function toMe(user: User): Me {
  const { id, firstName, lastName, email, role, preferredLocale } = user;
  return { id, firstName, lastName, email, role, preferredLocale };
}
