import { TestBed } from '@angular/core/testing';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { App } from '@app/app';
import { selectCurrentUser, selectIsAuthenticated } from '@store/auth/auth.selectors';
import { AuthActions } from '@store/auth/auth.actions';
import { NotificationsActions } from '@store/notifications/notifications.actions';
import {
  selectNotifications,
  selectUnreadNotificationCount,
} from '@store/notifications/notifications.selectors';
import { AppNotification } from '@models/notification.model';

class TestApp extends App {
  get dropdown() {
    return this.showNotificationsDropdown;
  }
  logout() {
    this.onLogout();
  }
}

describe('App notification shell', () => {
  let app: TestApp;
  let store: MockStore;

  const event: AppNotification = {
    id: '1',
    userId: 'a',
    type: 'report.created',
    title: 'Report',
    message: 'Created',
    isRead: false,
    createdAt: '2026-10-20T00:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideMockStore({
          selectors: [
            { selector: selectIsAuthenticated, value: true },
            { selector: selectCurrentUser, value: { id: 'a', role: 'student', name: 'A' } },
            { selector: selectNotifications, value: [event] },
            { selector: selectUnreadNotificationCount, value: 1 },
          ],
        }),
      ],
    });

    store = TestBed.inject(MockStore);
    app = TestBed.runInInjectionContext(() => new TestApp());
  });

  it('dispatches mark-as-read intent', () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    app.markAsRead('1');
    expect(dispatchSpy).toHaveBeenCalledWith(
      NotificationsActions.markAsReadRequested({ id: '1' }),
    );
  });

  it('dispatches mark-all-as-read intent', () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    app.markAllAsRead();
    expect(dispatchSpy).toHaveBeenCalledWith(NotificationsActions.markAllAsReadRequested());
  });

  it('dispatches logout and closes dropdown', () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    app.toggleNotificationsDropdown();
    expect(app.dropdown).toBe(true);
    app.logout();
    expect(app.dropdown).toBe(false);
    expect(dispatchSpy).toHaveBeenCalledWith(AuthActions.logout());
  });
});
