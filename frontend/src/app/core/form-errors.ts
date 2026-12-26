import {
  StandardSchemaValidationError,
  type FieldState,
  type FieldTree,
  type ValidationError,
} from '@angular/forms/signals';
import { toFieldErrorCode } from '@dormitory/shared';
import { apiError, errorText, type ErrorText } from './api-error';

/** Key of the text for the first error of a field. Rules and the server use the same codes. */
export function fieldErrorKey(field: Pick<FieldState<unknown>, 'errors'>): string {
  const error = field.errors()[0];
  const code =
    error instanceof StandardSchemaValidationError ? error.issue.message : error?.message;
  return `fieldErrors.${toFieldErrorCode(code ?? '')}`;
}

export interface FormErrors {
  /** Return these from the submit action, and they appear next to their fields. */
  fields: ValidationError.WithOptionalFieldTree[];
  /** Everything that does not belong to a field of this form. */
  text: ErrorText | undefined;
}

/** Divides an error from the server between the fields and the rest of the form. */
export function formErrors<Model>(form: FieldTree<Model>, error: unknown): FormErrors {
  const body = apiError(error);
  if (body?.code !== 'VALIDATION_FAILED') {
    return { fields: [], text: errorText(error) };
  }

  const tree = form as unknown as Readonly<Record<string, FieldTree<unknown> | undefined>>;
  const fields = body.details.flatMap(({ field, code }) => {
    const fieldTree = tree[field];
    return fieldTree ? [{ kind: 'server', message: code, fieldTree }] : [];
  });
  const allShown = fields.length > 0 && fields.length === body.details.length;
  return { fields, text: allShown ? undefined : errorText(error) };
}

/** Moves to the first field with an error, so that it is seen on a phone and read aloud. */
export function focusFirstError<Model>(form: FieldTree<Model>): void {
  form().errorSummary()[0]?.fieldTree().focusBoundControl();
}
