import { Component, input } from '@angular/core';
import { UserRoleCardComponent } from '@components/common/user-role-card/user-role-card.component';
import { User } from '@models/user/user.model';

@Component({
  imports: [UserRoleCardComponent],
  selector: 'app-navbar-user-display',
  styleUrl: 'navbar-user-display.component.scss',
  templateUrl: 'navbar-user-display.component.html',
})
export class NavbarUserDisplayComponent {
  user = input<User | null>();
  orientation = input<'horizontal' | 'vertical'>('horizontal');
}
