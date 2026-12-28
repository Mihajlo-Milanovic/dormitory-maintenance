import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  validate,
  validateStandardSchema,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { COMMENT_MAX_LENGTH, z } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Observable } from 'rxjs';
import { fieldErrorKey, focusFirstError } from '../../core/form-errors';

/** All texts are keys in the language files. */
export interface CommentDialogData<Choice extends string> {
  title: string;
  text?: string;
  confirm: string;
  /** The button that closes the dialog without doing anything. "Cancel" if it is not given. */
  dismiss?: string;
  /** Without this, the comment is optional. */
  commentRequired?: boolean;
  /** Something that is chosen together with the comment. */
  choice?: {
    label: string;
    options: { value: Choice; label: string }[];
    /** Cannot be chosen again. */
    current: Choice;
  };
}

export interface CommentDialogResult<Choice extends string> {
  /** Empty if there was nothing to choose. */
  choice: Choice;
  /** Null if it was left empty. */
  comment: string | null;
}

const comment = z.string().trim().max(COMMENT_MAX_LENGTH, 'TOO_LONG');

/** Asks for a comment on a report, and says who will see it. */
@Component({
  selector: 'app-comment-dialog',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
  ],
  templateUrl: './comment-dialog.html',
  styleUrl: './comment-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentDialog {
  private readonly dialog =
    inject<MatDialogRef<CommentDialog, CommentDialogResult<string>>>(MatDialogRef);

  protected readonly data = inject<CommentDialogData<string>>(MAT_DIALOG_DATA);
  protected readonly form = form(
    signal({ choice: '', comment: '' }),
    (path) => {
      validate(path.choice, ({ value }) =>
        this.data.choice && value() === '' ? { kind: 'choice', message: 'REQUIRED' } : undefined,
      );
      validateStandardSchema(
        path.comment,
        this.data.commentRequired ? comment.min(1, 'REQUIRED') : comment,
      );
    },
    {
      submission: {
        action: () => {
          const { choice, comment } = this.form().value();
          this.dialog.close({ choice, comment: comment.trim() || null });
          return Promise.resolve(undefined);
        },
        onInvalid: (form) => focusFirstError(form),
      },
    },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  /** Gives undefined if the dialog was closed without confirming. */
  static open<Choice extends string>(
    dialog: MatDialog,
    data: CommentDialogData<Choice>,
  ): Observable<CommentDialogResult<Choice> | undefined> {
    return dialog
      .open<CommentDialog, CommentDialogData<Choice>, CommentDialogResult<Choice>>(CommentDialog, {
        data,
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed();
  }
}
