import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import {
  FIELD_ERROR_CODES,
  IMPORT_COLUMNS,
  IMPORT_MAX_ROWS,
  type ImportErrorCode,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import {
  selectImportFailure,
  selectImporting,
  selectImportResult,
} from '../../../state/accounts/accounts.selectors';

/** Creates students from a CSV file. The server checks the file and names every wrong row. */
@Component({
  selector: 'app-account-import',
  imports: [MatButtonModule, MatProgressBarModule, RouterLink, TranslocoPipe],
  templateUrl: './account-import.html',
  styleUrl: './account-import.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountImport {
  private readonly store = inject(Store);

  protected readonly importing = this.store.selectSignal(selectImporting);
  protected readonly result = this.store.selectSignal(selectImportResult);
  protected readonly failure = this.store.selectSignal(selectImportFailure);
  /** Problems with the whole file have no row. */
  protected readonly fileErrors = computed(
    () => this.failure()?.errors.filter(({ row }) => row === null) ?? [],
  );
  protected readonly rowErrors = computed(
    () => this.failure()?.errors.filter(({ row }) => row !== null) ?? [],
  );

  protected readonly file = signal<File | undefined>(undefined);
  protected readonly limits = { columns: IMPORT_COLUMNS.join(', '), rows: IMPORT_MAX_ROWS };

  constructor() {
    this.store.dispatch(AccountsActions.openImport());
  }

  protected choose(input: HTMLInputElement): void {
    this.file.set(input.files?.[0]);
    // Otherwise the browser would not notice when the same file is chosen again.
    input.value = '';
  }

  protected submit(): void {
    const file = this.file();
    if (file) {
      this.store.dispatch(AccountsActions.import({ file }));
      // Browsers refuse to send a file that was changed after it was chosen.
      this.file.set(undefined);
    }
  }

  protected errorKey(code: ImportErrorCode): string {
    const isFieldError = FIELD_ERROR_CODES.some((fieldCode) => fieldCode === code);
    return `${isFieldError ? 'fieldErrors' : 'importErrors'}.${code}`;
  }
}
