import type { Locale } from './locales.js';
import type { Role } from './roles.js';

/** The logged-in user. */
export interface Me {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  preferredLocale: Locale;
}
