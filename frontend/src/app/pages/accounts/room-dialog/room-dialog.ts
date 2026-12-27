import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, validateStandardSchema } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { moveStudentSchema } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Observable } from 'rxjs';
import { focusFirstError } from '../../../core/form-errors';
import { RoomSelect } from '../../../shared/room-select/room-select';

export interface RoomDialogData {
  /** Keys of the texts. */
  title: string;
  confirm: string;
  /** The room that is not offered. */
  currentRoomId?: string;
}

/** Asks for a room when a student is moved or reactivated. */
@Component({
  selector: 'app-room-dialog',
  imports: [FormField, FormRoot, MatButtonModule, MatDialogModule, RoomSelect, TranslocoPipe],
  templateUrl: './room-dialog.html',
  styleUrl: './room-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomDialog {
  private readonly dialog = inject<MatDialogRef<RoomDialog, string>>(MatDialogRef);

  protected readonly data = inject<RoomDialogData>(MAT_DIALOG_DATA);
  protected readonly form = form(
    signal({ roomId: '' }),
    (path) => validateStandardSchema(path, moveStudentSchema),
    {
      submission: {
        action: () => {
          this.dialog.close(this.form().value().roomId);
          return Promise.resolve(undefined);
        },
        onInvalid: (form) => focusFirstError(form),
      },
    },
  );

  /** Gives the id of the room, or undefined if the dialog was closed without choosing. */
  static open(dialog: MatDialog, data: RoomDialogData): Observable<string | undefined> {
    return dialog
      .open<RoomDialog, RoomDialogData, string>(RoomDialog, {
        data,
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed();
  }
}
