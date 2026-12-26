import { emailSchema } from './auth.js';
import { LOCALES, type Locale } from './locales.js';
import type { Role } from './roles.js';
import { z } from './validation.js';

/** The logged-in user. */
export interface Me {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  preferredLocale: Locale;
}

export const updateMeSchema = z.object({ preferredLocale: z.enum(LOCALES) });
export type UpdateMe = z.infer<typeof updateMeSchema>;

export const emailChangeSchema = z.object({ newEmail: emailSchema });
export type EmailChangeRequest = z.infer<typeof emailChangeSchema>;

export interface EmailChangeResult {
  /** False means that the link could not be sent, so the user has to try again. */
  emailSent: boolean;
}
