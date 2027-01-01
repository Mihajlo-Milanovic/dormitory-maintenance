import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, validateStandardSchema } from '@angular/forms/signals';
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
import {
  ESTIMATE_UNITS,
  setEstimateSchema,
  type Estimate,
  type EstimateUnit,
  type SetEstimate,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Observable } from 'rxjs';
import { fieldErrorKey, focusFirstError } from '../../../core/form-errors';

interface EstimateModel {
  /** Null while the field is empty. */
  value: number | null;
  unit: EstimateUnit;
  comment: string;
}

/** Asks a janitor how long the repair will take. Starts with the earlier estimate. */
@Component({
  selector: 'app-estimate-dialog',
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
  templateUrl: './estimate-dialog.html',
  styleUrl: './estimate-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateDialog {
  private readonly dialog = inject<MatDialogRef<EstimateDialog, SetEstimate>>(MatDialogRef);
  private readonly current = inject<Estimate | null>(MAT_DIALOG_DATA);

  protected readonly units = ESTIMATE_UNITS;
  protected readonly form = form(
    signal<EstimateModel>({
      value: this.current?.value ?? null,
      unit: this.current?.unit ?? 'hours',
      comment: '',
    }),
    (path) => validateStandardSchema(path, () => setEstimateSchema),
    {
      submission: {
        action: () => {
          // Also removes the spaces around the comment.
          this.dialog.close(setEstimateSchema.parse(this.form().value()));
          return Promise.resolve(undefined);
        },
        onInvalid: (form) => focusFirstError(form),
      },
    },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  /** Gives undefined if the dialog was closed without saving. */
  static open(dialog: MatDialog, current: Estimate | null): Observable<SetEstimate | undefined> {
    return dialog
      .open<EstimateDialog, Estimate | null, SetEstimate>(EstimateDialog, {
        data: current,
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed();
  }
}
