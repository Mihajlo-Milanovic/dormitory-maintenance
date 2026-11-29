import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Actions, ofType } from '@ngrx/effects';
import { MatModules } from '@app/core/ui/material-modules';
import { roleLabel } from '@models/user-role.model';
import { specializationLabel } from '@models/janitor-specialication.model';
import { User } from '@models/user.model';
import { Store } from '@ngrx/store';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';

@Component({
  imports: [...MatModules],
  selector: 'app-user-table',
  styleUrl: 'user-table.scss',
  templateUrl: 'user-table.html',
})
export class UserTable {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  protected displayedColumns = ['user', 'role', 'specialization', 'status', 'actions'];
  protected readonly roleLabel = roleLabel;
  protected readonly specializationLabel = specializationLabel;

  protected readonly notice = signal<string>('');

  users = input<User[]>([]);

  constructor() {
    this.actions$
      .pipe(
        ofType(
          AdminUsersActions.resendActivationEmailSuccess,
          AdminUsersActions.resendActivationEmailFailure,
          AdminUsersActions.updateUserFailure,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((action) => {
        switch (action.type) {
          case AdminUsersActions.resendActivationEmailSuccess.type:
            this.notice.set(
              action.emailSent
                ? action.message
                : 'Activation email failed. Check the backend SMTP configuration.',
            );
            break;
          case AdminUsersActions.resendActivationEmailFailure.type:
            this.notice.set(action.error);
            break;
          default:
            this.notice.set(action.error);
        }
      });
  }

  toggleActive(user: User): void {
    this.store.dispatch(
      AdminUsersActions.updateUser({ id: user.id, payload: { isActive: !user.isActive } }),
    );
  }

  canEnable(user: User): boolean {
    return user.isActive || !!user.activatedAt;
  }

  resendActivation(user: User): void {
    this.notice.set('');
    this.store.dispatch(AdminUsersActions.resendActivationEmail({ id: user.id }));
  }

  protected specializationText(user: User): string[] {
    return user?.specializations ?? [].map((it) => specializationLabel(it));
  }
}
