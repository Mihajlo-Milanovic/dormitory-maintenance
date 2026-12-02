import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Store } from '@ngrx/store';
import { selectCurrentUser, selectIsAuthenticated } from '@store/auth/auth.selectors';
import {
  selectNotifications,
  selectUnreadNotificationCount,
} from '@store/notifications/notifications.selectors';
import { roleLabel } from '@models/user-role.model';
import { NotificationsActions } from '@store/notifications/notifications.actions';
import { AuthActions } from '@store/auth/auth.actions';
import { MatModules } from '@app/core/ui/material-modules';
import { AsyncPipe } from '@angular/common';
import { UserRoleCardComponent } from '@components/common/user-role-card/user-role-card.component';
import { NavbarUserDisplayComponent } from '@components/common/navbar-user-display/navbar-user-display.component';
import { MatTabNavPanel } from '@angular/material/tabs';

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
    RouterOutlet,
    ...MatModules,
    AsyncPipe,
    UserRoleCardComponent,
    NavbarUserDisplayComponent,
    MatTabNavPanel,
    RouterLink,
  ],
})
export class NavbarComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly store = inject(Store);

  readonly isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  // drawerOpened = computed(() => this.isHandset() || this.drawer.opened);

  protected readonly roleLabel = roleLabel;
  protected readonly isAuthenticated$ = this.store.select(selectIsAuthenticated);
  protected readonly currentUser = this.store.selectSignal(selectCurrentUser);
  protected readonly notifications$ = this.store.select(selectNotifications);
  protected readonly unreadCount$ = this.store.select(selectUnreadNotificationCount);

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
    this.showNotificationsDropdown = false;
    this.store.dispatch(AuthActions.logout());
  }
}
