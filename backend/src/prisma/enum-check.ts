import type { Locale, Role } from '@dormitory/shared';
import type { Locale as DatabaseLocale, Role as DatabaseRole } from '../generated/prisma/enums.js';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// The build stops here if a list in schema.prisma differs from the one in shared.
export const rolesAreTheSame: Same<Role, DatabaseRole> = true;
export const localesAreTheSame: Same<Locale, DatabaseLocale> = true;
