/** Distinguishes activation invitations from password-reset links. */
export enum ActivationTokenPurpose {
  INVITE = 'INVITE',
  PASSWORD_RESET = 'PASSWORD_RESET',
}
