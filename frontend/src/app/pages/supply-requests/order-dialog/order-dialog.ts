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
import { orderSuppliesSchema } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Observable } from 'rxjs';
import { fieldErrorKey, focusFirstError } from '../../../core/form-errors';

/** Asks when the supplies should arrive. Starts with the earlier day, if they are ordered. */
@Component({
  selector: 'app-order-dialog',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoPipe,
  ],
  templateUrl: './order-dialog.html',
  styleUrl: './order-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDialog {
  private readonly dialog = inject<MatDialogRef<OrderDialog, string>>(MatDialogRef);
  protected readonly current = inject<string | null>(MAT_DIALOG_DATA);

  protected readonly form = form(
    signal({ expectedAt: this.current ?? '' }),
    (path) => validateStandardSchema(path, orderSuppliesSchema),
    {
      submission: {
        action: () => {
          this.dialog.close(this.form().value().expectedAt);
          return Promise.resolve(undefined);
        },
        onInvalid: (form) => focusFirstError(form),
      },
    },
  );
  protected readonly fieldErrorKey = fieldErrorKey;
  protected readonly today = toDay(new Date());

  /** Gives the day as YYYY-MM-DD, or undefined if the dialog was closed without saving. */
  static open(dialog: MatDialog, current: string | null): Observable<string | undefined> {
    return dialog
      .open<OrderDialog, string | null, string>(OrderDialog, {
        data: current,
        width: '400px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed();
  }
}

/** The day on this device, which can differ from the one in UTC. */
function toDay(date: Date): string {
  const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return parts.map((part) => String(part).padStart(2, '0')).join('-');
}
