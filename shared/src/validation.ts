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

/** Spaces around the text do not count. */
export function requiredText(maxLength: number) {
  return z.string().trim().min(1, 'REQUIRED').max(maxLength, 'TOO_LONG');
}

/** An empty number field has the value null. */
export function wholeNumber(min: number, max: number) {
  return z
    .number({
      error: ({ input }) => (input === undefined || input === null ? 'REQUIRED' : 'INVALID_VALUE'),
    })
    .int()
    .min(min, 'OUT_OF_RANGE')
    .max(max, 'OUT_OF_RANGE');
}
