import { Component, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { map } from 'rxjs/operators';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Store } from '@ngrx/store';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import {
  selectNotifications,
  selectUnreadNotificationCount,
} from '@store/notifications/notifications.selectors';
import { UserRole } from '@models/user/user-role.model';
import { Screen } from '@models/nav/screen.model';
import { NotificationsActions } from '@store/notifications/notifications.actions';
import { AuthActions } from '@store/auth/auth.actions';
import { AsyncPipe } from '@angular/common';
import { NavbarUserDisplayComponent } from '@components/common/navbar-user-display/navbar-user-display.component';
import { MatBadge } from '@angular/material/badge';

@Component({
  selector: 'app-navbar',
  templateUrl: 'navbar.component.html',
  styleUrl: 'navbar.component.scss',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    AsyncPipe,
    NavbarUserDisplayComponent,
    RouterLink,
    MatBadge,
    RouterLinkActive,
  ],
})
export class NavbarComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly store = inject(Store);

  readonly isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  protected readonly drawer = viewChild<MatSidenav>('drawer');
  protected readonly currentUser = this.store.selectSignal(selectCurrentUser);
  protected readonly notifications$ = this.store.select(selectNotifications);
  protected readonly unreadCount$ = this.store.select(selectUnreadNotificationCount);

  private readonly screens: Record<UserRole, Screen[]> = {
    admin: [
      { name: 'Supply requests', path: '/admin/supplies', icon: 'SHOPPING_CART' },
      {
        name: 'Reassignment & severity',
        path: '/admin/reassignment',
        icon: 'FIND_REPLACE',
      },
      { name: 'User management', path: '/admin/users', icon: 'SUPERVISOR_ACCOUNT' },
    ],
    student: [{ name: 'My reports', path: '/student', icon: 'LIST' }],
    janitor: [
      { name: 'Active Job', path: '/janitor/my-jobs', icon: 'BUILD' },
      { name: 'Job Feed', path: '/janitor', icon: 'LIST' },
    ],
  };

  protected showNotificationsDropdown = false;

  toggleNotificationsDropdown(): void {
    this.showNotificationsDropdown = !this.showNotificationsDropdown;
  }

  markAsRead(id: string): void {
    this.store.dispatch(NotificationsActions.markAsReadRequested({ id }));
  }

  markAllAsRead(): void {
    this.store.dispatch(NotificationsActions.markAllAsReadRequested());
  }

  protected onLogout(): void {
    this.drawer()?.close();
    this.showNotificationsDropdown = false;
    this.store.dispatch(AuthActions.logout());
  }
}
