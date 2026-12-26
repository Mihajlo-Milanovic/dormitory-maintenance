import { emailSchema, nameSchema } from './auth.js';
import { CATEGORIES, type Category } from './categories.js';
import type { Locale } from './locales.js';
import { MANAGED_ROLES, ROLES, type Role } from './roles.js';
import { z } from './validation.js';

export const ACCOUNT_STATUSES = ['active', 'not_activated', 'deactivated'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** An account as seen by whoever manages it. */
export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  preferredLocale: Locale;
  createdAt: string;
  status: AccountStatus;
  /** Stays true after deactivation. The email can be edited only while it is false. */
  activated: boolean;
  /** The account waits for activation, and its newest link has not been sent (yet). */
  emailNotSent: boolean;
  /** Null for everyone who is not a janitor. */
  specializations: Category[] | null;
}

export interface AccountList {
  items: Account[];
  /** The number of accounts on all pages. */
  total: number;
}

export interface AccountResult {
  account: Account;
  /** Whether the activation link was sent. Null when no email was needed. */
  emailSent: boolean | null;
}

/**
 * Whether a manager can create or reactivate accounts with a role.
 * Students are left out until rooms exist, because each student needs a bed.
 */
export function canAdd(manager: Role, role: Role): boolean {
  return MANAGED_ROLES[manager].includes(role) && role !== 'student';
}

/** Kinds of repairs a janitor takes. Repeated values are removed. */
export const specializationsSchema = z
  .array(z.enum(CATEGORIES))
  .min(1, 'REQUIRED')
  .transform((values) => [...new Set(values)]);

const person = { firstName: nameSchema, lastName: nameSchema, email: emailSchema };

export const createAccountSchema = z.discriminatedUnion(
  'role',
  [
    z.object({ role: z.literal('janitor'), ...person, specializations: specializationsSchema }),
    z.object({
      role: z.enum(ROLES).exclude(['janitor']),
      ...person,
      specializations: z.undefined().optional(),
    }),
  ],
  {
    error: ({ input }) =>
      (input as { role?: unknown } | undefined)?.role === undefined ? 'REQUIRED' : 'INVALID_VALUE',
  },
);
export type CreateAccount = z.infer<typeof createAccountSchema>;

/** Only the fields that are sent are changed. */
export const updateAccountSchema = z
  .object({ ...person, specializations: specializationsSchema })
  .partial();
export type UpdateAccount = z.infer<typeof updateAccountSchema>;

export const ACCOUNTS_PAGE_SIZE = 25;
export const ACCOUNTS_PAGE_SIZE_MAX = 100;

/** Values in an address are text, so numbers and yes/no values are converted. */
export const accountQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'OUT_OF_RANGE').max(1_000_000, 'OUT_OF_RANGE').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, 'OUT_OF_RANGE')
    .max(ACCOUNTS_PAGE_SIZE_MAX, 'OUT_OF_RANGE')
    .default(ACCOUNTS_PAGE_SIZE),
  /** Part of a name or an email. With several words, each of them must be found. */
  search: z.string().trim().max(200, 'TOO_LONG').optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(ACCOUNT_STATUSES).optional(),
  emailNotSent: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export type AccountQuery = z.infer<typeof accountQuerySchema>;
