import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, output, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { selectAdminUsersSaving } from '@store/admin-users/admin-users.selectors';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { CsvImportResult, CsvImportRowError } from '@models/csv-import-result.model';
import { JanitorSpecializations } from '@models/janitor-specialication.model';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MatCard,
  MatCardActions,
  MatCardContent,
  MatCardHeader,
  MatCardTitle,
} from '@angular/material/card';
import { MatFormField, MatHint, MatInput, MatLabel } from '@angular/material/input';
import { MatIcon } from '@angular/material/icon';
import { InfoContainerComponent } from '@components/common/info/info-container.component';

const MAX_CSV_BYTES = 1024 * 1024;

@Component({
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ErrorContainerComponent,
    MatButton,
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatCardContent,
    MatFormField,
    MatLabel,
    MatInput,
    MatCardActions,
    MatIcon,
    MatIconButton,
    ErrorContainerComponent,
    ErrorContainerComponent,
    InfoContainerComponent,
  ],
  selector: 'app-csv-import-form',
  styleUrl: 'csv-import-form.scss',
  templateUrl: 'csv-import-form.html',
})
export class CsvImportForm implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  showCsvImport = output<boolean>();
  protected readonly saving$ = this.store.select(selectAdminUsersSaving);
  protected readonly specializationOptions = JanitorSpecializations.join(', ');
  protected csvText = signal<string>('');
  protected formError = signal<string>('');
  protected importResult = signal<CsvImportResult | null>(null);

  protected showHelp = signal<boolean>(false);
  toggleHelp(): void {
    this.showHelp.set(!this.showHelp());
  }

  importCsv(): void {
    if (!this.csvText) {
      this.formError.set('Please enter CSV data.');
      return;
    }
    this.formError.set('');
    this.importResult.set(null);
    this.store.dispatch(AdminUsersActions.importUsersCsv({ csv: this.csvText() }));
  }

  protected rowErrorText(error: CsvImportRowError): string {
    return `Row ${error.row}${error.field ? ` (${error.field})` : ''}: ${error.message}`;
  }

  ngOnInit() {
    this.actions$
      .pipe(ofType(AdminUsersActions.importUsersCsvSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ result }) => {
        this.importResult.set(result);
        const emailFailures = result.emailFailures ?? [];
        if (result.errors.length === 0 && emailFailures.length === 0) {
          this.csvText.set('');
          this.formError.set('');
          this.showCsvImport.emit(false);
        } else if (emailFailures.length > 0) {
          this.formError.set(
            `Imported ${result.imported} user(s), but activation email failed for ${emailFailures
              .map((failure) => failure.email)
              .join(
                ', ',
              )}. Check SMTP settings and use "Resend activation email" from the user list.`,
          );
        }
      });
    this.actions$
      .pipe(ofType(AdminUsersActions.importUsersCsvFailure), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ error }) => this.formError.set(error));
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (file.size > MAX_CSV_BYTES) {
      this.formError.set('CSV file must be smaller than 1 MB.');
      input.value = '';
      return;
    }

    const isCsv = file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
    if (!isCsv) {
      this.formError.set('Please select a .csv file.');
      input.value = '';
      return;
    }

    this.csvText.set(await file.text());
    input.value = '';
    this.formError.set('');
    this.importResult.set(null);
  }
}
