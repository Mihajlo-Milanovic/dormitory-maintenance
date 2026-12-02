import { Component, input } from '@angular/core';
import { roleLabel, UserRole } from '@models/user-role.model';

@Component({
  imports: [],
  selector: 'app-user-role-card',
  styleUrl: 'user-role-card.component.scss',
  templateUrl: 'user-role-card.component.html',
})
export class UserRoleCardComponent {
  protected readonly roleLabel = roleLabel;
  role = input<UserRole>();
}
