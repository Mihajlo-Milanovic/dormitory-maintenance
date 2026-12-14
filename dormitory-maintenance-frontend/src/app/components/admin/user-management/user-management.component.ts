import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { User } from '@models/user/user.model';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import {
  selectAdminUsersError,
  selectAdminUsersLoading,
  selectAllAdminUsers,
} from '@store/admin-users/admin-users.selectors';
import { MatModules } from '@app/core/ui/material-modules';
import { UserTable } from '@components/admin/user-table/user-table';
import { UserCreationForm } from '@components/admin/user-creation-form/user-creation-form';
import { CsvImportForm } from '@components/admin/csv-import-form/csv-import-form';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ...MatModules,
    UserTable,
    UserCreationForm,
    CsvImportForm,
    ErrorContainerComponent,
  ],
  templateUrl: 'user-management.component.html',
  styleUrl: 'user-management.component.scss',
})
export class UserManagementComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  protected showCreateForm = signal(false);
  protected showCsvImport = signal(false);

  protected readonly users$ = this.store.select(selectAllAdminUsers);
  protected readonly loading$ = this.store.select(selectAdminUsersLoading);
  protected readonly error$ = this.store.select(selectAdminUsersError);

  ngOnInit(): void {
    this.actions$
      .pipe(ofType(AdminUsersActions.updateUserFailure), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ error }) => alert(error));

    this.loadUsers();
  }

  loadUsers(): void {
    this.store.dispatch(AdminUsersActions.loadUsers());
  }

  toggleCreateForm(): void {
    this.showCsvImport.set(false);
    this.showCreateForm.update((it) => !it);
  }

  toggleCsvImport(): void {
    this.showCreateForm.set(false);
    this.showCsvImport.update((it) => !it);
  }
}
