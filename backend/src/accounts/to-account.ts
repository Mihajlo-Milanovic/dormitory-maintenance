import { CATEGORIES, type Account, type AccountStatus } from '@dormitory/shared';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * A link that can still be used and was not sent. A new link always invalidates the earlier ones,
 * so this can only be the newest.
 */
const UNSENT_LINK = {
  purpose: 'activation',
  usedAt: null,
  sentAt: null,
} satisfies Prisma.EmailTokenWhereInput;

export const WITH_STATUS = {
  not_activated: { activatedAt: null, deactivatedAt: null },
  active: { activatedAt: { not: null }, deactivatedAt: null },
  deactivated: { deactivatedAt: { not: null } },
} satisfies Record<AccountStatus, Prisma.UserWhereInput>;

export const WITH_UNSENT_EMAIL = {
  ...WITH_STATUS.not_activated,
  emailTokens: { some: UNSENT_LINK },
} satisfies Prisma.UserWhereInput;

/** Everything `toAccount` needs. */
export const ACCOUNT_DETAILS = {
  specializations: { select: { category: true } },
  _count: { select: { jobs: { where: { endedAt: null } } } },
  emailTokens: { where: UNSENT_LINK, select: { id: true }, take: 1 },
  roomAssignments: {
    where: { to: null },
    select: { room: { select: { id: true, number: true } } },
    take: 1,
  },
} satisfies Prisma.UserInclude;

type UserWithDetails = Prisma.UserGetPayload<{ include: typeof ACCOUNT_DETAILS }>;

/** Only what a manager may see. The row in the database also has the password hash. */
export function toAccount(user: UserWithDetails): Account {
  const { id, firstName, lastName, email, role, preferredLocale } = user;
  const status = statusOf(user);
  const chosen = user.specializations.map(({ category }) => category);
  return {
    id,
    firstName,
    lastName,
    email,
    role,
    preferredLocale,
    createdAt: user.createdAt.toISOString(),
    status,
    activated: user.activatedAt !== null,
    emailNotSent: status === 'not_activated' && user.emailTokens.length > 0,
    // Always in the same order
    specializations:
      role === 'janitor' ? CATEGORIES.filter((category) => chosen.includes(category)) : null,
    unfinishedJobs: role === 'janitor' ? user._count.jobs : null,
    room: user.roomAssignments[0]?.room ?? null,
  };
}

function statusOf(user: UserWithDetails): AccountStatus {
  if (user.deactivatedAt) {
    return 'deactivated';
  }
  return user.activatedAt ? 'active' : 'not_activated';
}
