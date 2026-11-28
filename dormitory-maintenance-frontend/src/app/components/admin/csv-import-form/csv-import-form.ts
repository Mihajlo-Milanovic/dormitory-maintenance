import { Component, DestroyRef, inject, OnInit, output, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatModules } from '@app/core/ui/material-modules';
import { ErrorContainer } from '@components/common/error/error-container.component';

@Component({
  imports: [ReactiveFormsModule, FormsModule, ...MatModules, ErrorContainer],
  selector: 'app-csv-import-form',
  styleUrl: 'csv-import-form.scss',
  templateUrl: 'csv-import-form.html',
})
export class CsvImportForm implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  showCsvImport = output<boolean>();
  protected csvText = '';
  protected formError = signal<string>('');

  importCsv(): void {
    if (!this.csvText) {
      this.formError.set('Please enter CSV data.');
      return;
    }
    this.store.dispatch(AdminUsersActions.importUsersCsv({ csv: this.csvText }));
  }

  ngOnInit() {
    this.actions$
      .pipe(ofType(AdminUsersActions.importUsersCsvSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.csvText = '';
        this.formError.set('');
        this.showCsvImport.emit(false);
        alert('Users imported successfully.');
      });
  }

  alertMessage(message: string) {
    alert(message);
  }
}
