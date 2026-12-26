import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, type Observable } from 'rxjs';

/** Keys of the texts in the language files. */
export interface ConfirmTexts {
  title: string;
  text: string;
  params?: Record<string, unknown>;
  /** The button says what will happen, for example "Deactivate". */
  confirm: string;
}

/** Asks before an action that affects someone else. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatButtonModule, MatDialogModule, TranslocoPipe],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  protected readonly texts = inject<ConfirmTexts>(MAT_DIALOG_DATA);

  /** Closing the dialog in any other way also means no. */
  static open(dialog: MatDialog, texts: ConfirmTexts): Observable<boolean> {
    return dialog
      .open<ConfirmDialog, ConfirmTexts, boolean>(ConfirmDialog, {
        data: texts,
        maxWidth: 'min(480px, 100vw - 32px)',
      })
      .afterClosed()
      .pipe(map((confirmed) => confirmed === true));
  }
}
