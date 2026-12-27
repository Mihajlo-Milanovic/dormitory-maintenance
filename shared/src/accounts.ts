import { emailSchema, nameSchema } from './auth.js';
import { CATEGORIES, type Category } from './categories.js';
import type { Locale } from './locales.js';
import { ROLES, type Role } from './roles.js';
import { roomIdSchema, roomNumberSchema } from './rooms.js';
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
  /** Null for everyone who does not live in a room now. */
  room: { id: string; number: string } | null;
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

/** Kinds of repairs a janitor takes. Repeated values are removed. */
export const specializationsSchema = z
  .array(z.enum(CATEGORIES))
  .min(1, 'REQUIRED')
  .transform((values) => [...new Set(values)]);

const person = { firstName: nameSchema, lastName: nameSchema, email: emailSchema };

/** For a field that the role does not have. */
const absent = z.undefined().optional();

export const createAccountSchema = z.discriminatedUnion(
  'role',
  [
    z.object({
      role: z.literal('janitor'),
      ...person,
      specializations: specializationsSchema,
      roomId: absent,
    }),
    z.object({
      role: z.literal('student'),
      ...person,
      specializations: absent,
      roomId: roomIdSchema,
    }),
    z.object({
      role: z.enum(ROLES).exclude(['janitor', 'student']),
      ...person,
      specializations: absent,
      roomId: absent,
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

export const moveStudentSchema = z.object({ roomId: roomIdSchema });
export type MoveStudent = z.infer<typeof moveStudentSchema>;

/** The room is needed for a student and refused for everyone else. */
export const reactivateSchema = z.object({ roomId: roomIdSchema.optional() });
export type Reactivate = z.infer<typeof reactivateSchema>;

/** One row of a file with students. */
export const importRowSchema = z.object({ ...person, roomNumber: roomNumberSchema });
export type ImportRow = z.infer<typeof importRowSchema>;

/** The columns that a file must have. */
export type ImportColumn = keyof ImportRow;
export const IMPORT_COLUMNS = importRowSchema.keyof().options;

export interface ImportResult {
  /** The number of new accounts. Their activation links are sent afterwards. */
  created: number;
}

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
