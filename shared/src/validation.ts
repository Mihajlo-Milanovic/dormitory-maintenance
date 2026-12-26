import * as z from 'zod';
import { FIELD_ERROR_CODES, type FieldErrorCode } from './errors.js';

// Built-in rules answer with a code instead of an English sentence.
z.config({
  customError: (issue): FieldErrorCode =>
    issue.input === undefined ? 'REQUIRED' : 'INVALID_VALUE',
});

/** Always import `z` from this package, so that the setting above is applied. */
export { z };

/** Turns the message of a validation rule into a code. */
export function toFieldErrorCode(message: string): FieldErrorCode {
  return FIELD_ERROR_CODES.find((code) => code === message) ?? 'INVALID_VALUE';
}
