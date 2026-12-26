import { createHash, randomBytes } from 'node:crypto';

/** A value that cannot be guessed, for links and sessions. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only this is saved, so nobody who reads the database can use the links or sessions. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
