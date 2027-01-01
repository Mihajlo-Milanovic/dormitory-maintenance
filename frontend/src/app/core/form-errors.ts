import {
  StandardSchemaValidationError,
  type FieldState,
  type FieldTree,
  type ValidationError,
} from '@angular/forms/signals';
import { toFieldErrorCode } from '@dormitory/shared';
import { serverError, type ErrorText, type ServerError } from './api-error';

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
  return showErrors(form, serverError(error));
}

/** The same for an error that was already read, for example in an NgRx effect. */
export function showErrors<Model>(form: FieldTree<Model>, error: ServerError): FormErrors {
  const fields = error.fields.flatMap(({ field, code }) => {
    const fieldTree = findField(form, field);
    return fieldTree ? [{ kind: 'server', message: code, fieldTree }] : [];
  });
  const allShown = fields.length > 0 && fields.length === error.fields.length;
  return { fields, text: allShown ? undefined : error.text };
}

type Fields = Readonly<Record<string, FieldTree<unknown> | undefined>>;

/** Also finds a field inside a list, such as `items.0.name`. */
function findField<Model>(form: FieldTree<Model>, path: string): FieldTree<unknown> | undefined {
  return path
    .split('.')
    .reduce<FieldTree<unknown> | undefined>(
      (tree, name) => (tree as unknown as Fields | undefined)?.[name],
      form as FieldTree<unknown>,
    );
}

/** Moves to the first field with an error, so that it is seen on a phone and read aloud. */
export function focusFirstError<Model>(form: FieldTree<Model>): void {
  form().errorSummary()[0]?.fieldTree().focusBoundControl();
}
