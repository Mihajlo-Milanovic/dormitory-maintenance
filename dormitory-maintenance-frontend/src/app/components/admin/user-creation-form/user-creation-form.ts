import { Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { MatModules } from '@app/core/ui/material-modules';
import {
  JanitorSpecialization,
  JanitorSpecializations,
  specializationLabel,
} from '@models/janitor-specialication.model';
import { roleLabel, UserRole, UserRoles } from '@models/user/user-role.model';
import { Actions, ofType } from '@ngrx/effects';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { User } from '@models/user/user.model';
import { Store } from '@ngrx/store';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';

@Component({
  imports: [...MatModules, FormsModule, ErrorContainerComponent],
  selector: 'app-user-creation-form',
  styleUrl: 'user-creation-form.scss',
  templateUrl: 'user-creation-form.html',
})
export class UserCreationForm implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly UserRoles = UserRoles;
  protected readonly roleLabel = roleLabel;
  protected readonly JanitorSpecializations = JanitorSpecializations;
  protected readonly specializationLabel = specializationLabel;

  showForm = output<boolean>();

  protected newRole: UserRole = 'janitor';
  protected newSpecializations: JanitorSpecialization[] = ['plumbing'];
  protected newName = '';
  protected newEmail = '';
  protected formError = signal<string>('');

  ngOnInit() {
    this.actions$
      .pipe(ofType(AdminUsersActions.createUserSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ emailSent }) => {
        this.newName = '';
        this.newEmail = '';
        this.newSpecializations = ['plumbing'];
        this.formError.set('');
        this.showForm.emit(false);
        alert(
          emailSent === false
            ? 'User created, but the activation email failed. Check SMTP settings and use "Resend activation email" from the user list.'
            : 'User created. Activation email sent.',
        );
      });

    this.actions$
      .pipe(ofType(AdminUsersActions.createUserFailure), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ error }) => this.formError.set(error));
  }

  createUser(): void {
    if (!this.newName || !this.newEmail) {
      this.formError.set('Please fill in name and email.');
      return;
    }
    if (this.newRole === 'janitor' && this.newSpecializations.length === 0) {
      this.formError.set('Please select at least one specialization.');
      return;
    }
    const payload: Partial<User> = {
      name: this.newName,
      email: this.newEmail,
      role: this.newRole,
      specializations: this.newRole === 'janitor' ? this.newSpecializations : undefined,
    };
    this.store.dispatch(AdminUsersActions.createUser({ payload }));
  }
}
