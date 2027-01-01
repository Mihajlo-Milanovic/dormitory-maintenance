import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { assignJobSchema, type AssignJob, type ReportDetails } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import type { Observable } from 'rxjs';
import { fieldErrorKey, focusFirstError } from '../../../core/form-errors';
import { ReportsActions } from '../../../state/reports/reports.actions';
import {
  selectAvailableJanitors,
  selectAvailableJanitorsError,
} from '../../../state/reports/reports.selectors';

type AssignedReport = Pick<ReportDetails, 'id' | 'janitor'>;

const formSchema = assignJobSchema.omit({ currentJanitorId: true });

/** Asks the supervisor who should do a job. Warns when that janitor has to pause another one. */
@Component({
  selector: 'app-assign-dialog',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    TranslocoPipe,
  ],
  templateUrl: './assign-dialog.html',
  styleUrl: './assign-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignDialog {
  private readonly store = inject(Store);
  private readonly dialog = inject<MatDialogRef<AssignDialog, AssignJob>>(MatDialogRef);
  /** As it was when the dialog opened, so the server notices if someone else has the job now. */
  protected readonly report = inject<AssignedReport>(MAT_DIALOG_DATA);

  protected readonly janitors = this.store.selectSignal(selectAvailableJanitors);
  protected readonly error = this.store.selectSignal(selectAvailableJanitorsError);

  private readonly model = signal({ janitorId: '', comment: '' });
  protected readonly form = form(
    this.model,
    (path) => validateStandardSchema(path, () => formSchema),
    {
      submission: {
        action: () => {
          this.dialog.close({
            ...formSchema.parse(this.model()),
            currentJanitorId: this.report.janitor?.id ?? null,
          });
          return Promise.resolve(undefined);
        },
        onInvalid: (form) => focusFirstError(form),
      },
    },
  );
  protected readonly chosen = computed(() =>
    this.janitors()?.find(({ id }) => id === this.model().janitorId),
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  constructor() {
    this.store.dispatch(ReportsActions.loadJanitors({ id: this.report.id }));
  }

  /** Gives undefined if the dialog was closed without saving. */
  static open(dialog: MatDialog, report: AssignedReport): Observable<AssignJob | undefined> {
    return dialog
      .open<AssignDialog, AssignedReport, AssignJob>(AssignDialog, {
        data: report,
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed();
  }
}
