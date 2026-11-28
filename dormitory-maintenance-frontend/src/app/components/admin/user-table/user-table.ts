import { Component, inject, input } from '@angular/core';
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

  protected displayedColumns = ['user', 'role', 'specialization', 'status'];
  protected readonly roleLabel = roleLabel;
  protected readonly specializationLabel = specializationLabel;

  users = input<User[]>([]);

  toggleActive(user: User): void {
    this.store.dispatch(
      AdminUsersActions.updateUser({ id: user.id, payload: { isActive: !user.isActive } }),
    );
  }

  protected specializationText(user: User): string[] {
    return user?.specializations ?? [].map((it) => specializationLabel(it));
  }
}
