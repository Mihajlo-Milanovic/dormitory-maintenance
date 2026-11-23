import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Store } from '@ngrx/store';
import { selectCurrentUser, selectIsAuthenticated } from '@store/auth/auth.selectors';
import { AuthActions } from '@store/auth/auth.actions';
import { NotificationsActions } from '@store/notifications/notifications.actions';
import {
  selectNotifications,
  selectUnreadNotificationCount,
} from '@store/notifications/notifications.selectors';
import { roleLabel } from '@models/user-role.model';
import { MatRegistries, MatModules } from './core/ui/material-modules';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, ...MatModules],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly store = inject(Store);
  private iconRegistry = inject(MatRegistries.MatIconRegistry);

  protected readonly roleLabel = roleLabel;
  protected readonly isAuthenticated$ = this.store.select(selectIsAuthenticated);
  protected readonly currentUser$ = this.store.select(selectCurrentUser);
  protected readonly notifications$ = this.store.select(selectNotifications);
  protected readonly unreadCount$ = this.store.select(selectUnreadNotificationCount);

  protected showNotificationsDropdown = false;

  ngOnInit(): void {
    this.iconRegistry.setDefaultFontSetClass('material-symbols-outlined');
  }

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
