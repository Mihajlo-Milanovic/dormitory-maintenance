import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './limits.js';
import { LOCALES } from './locales.js';
import { z } from './validation.js';

/** Emails are compared in lower case, so `Ana@x.rs` and `ana@x.rs` are the same account. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'REQUIRED')
  .max(EMAIL_MAX_LENGTH, 'TOO_LONG')
  .pipe(z.email('EMAIL_INVALID'));

export const nameSchema = z.string().trim().min(1, 'REQUIRED').max(NAME_MAX_LENGTH, 'TOO_LONG');

/** A password that is being set. */
export const newPasswordSchema = z
  .string()
  .min(1, { error: 'REQUIRED', abort: true })
  .min(PASSWORD_MIN_LENGTH, 'PASSWORD_TOO_SHORT')
  .max(PASSWORD_MAX_LENGTH, 'TOO_LONG');

/**
 * A password that is being checked. The minimum length is not checked, because it would hide the
 * message that the account is deactivated or not activated.
 */
export const enteredPasswordSchema = z
  .string()
  .min(1, 'REQUIRED')
  .max(PASSWORD_MAX_LENGTH, 'TOO_LONG');

export const loginSchema = z.object({ email: emailSchema, password: enteredPasswordSchema });
export type LoginRequest = z.infer<typeof loginSchema>;

export const activateSchema = z.object({
  token: z.string(),
  password: newPasswordSchema,
  preferredLocale: z.enum(LOCALES),
});
export type ActivateRequest = z.infer<typeof activateSchema>;

export const activationLinkSchema = z.object({ email: emailSchema });
export type ActivationLinkRequest = z.infer<typeof activationLinkSchema>;

export const passwordResetRequestSchema = z.object({ email: emailSchema });
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

export const passwordResetSchema = z.object({ token: z.string(), password: newPasswordSchema });
export type PasswordReset = z.infer<typeof passwordResetSchema>;

/** Confirms a new email address with the current password. */
export const emailChangeConfirmSchema = z.object({
  token: z.string(),
  password: enteredPasswordSchema,
});
export type EmailChangeConfirm = z.infer<typeof emailChangeConfirmSchema>;
