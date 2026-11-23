import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { NotificationsEffects } from './notifications.effects';
import { NotificationsActions } from './notifications.actions';
import { NotificationService } from '@services/notification.service';
import { WebSocketService } from '@services/websocket.service';
import { selectCurrentUser, selectIsAuthenticated } from '@store/auth/auth.selectors';
import { selectActiveNotificationUserId } from './notifications.selectors';
import { AppNotification } from '@models/notification.model';

describe('NotificationsEffects', () => {
  let actions$: Subject<any>;
  let effects: NotificationsEffects;
  let store: MockStore;
  let connected$: Subject<void>;
  let messages$: Subject<AppNotification>;
  let notificationService: {
    getNotifications: ReturnType<typeof vi.fn>;
    markAsRead: ReturnType<typeof vi.fn>;
    markAllAsRead: ReturnType<typeof vi.fn>;
  };
  let webSocketService: {
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    onConnected: ReturnType<typeof vi.fn>;
    onMessage: ReturnType<typeof vi.fn>;
  };

  const n = (overrides: Partial<AppNotification> = {}): AppNotification => ({
    id: '1',
    userId: 'a',
    type: 'report.created',
    title: 'Report',
    message: 'Created',
    isRead: false,
    createdAt: '2026-10-20T00:00:00Z',
    ...overrides,
  });

  beforeEach(() => {
    actions$ = new Subject();
    connected$ = new Subject<void>();
    messages$ = new Subject<AppNotification>();
    notificationService = {
      getNotifications: vi.fn(),
      markAsRead: vi.fn(),
      markAllAsRead: vi.fn(),
    };
    webSocketService = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      onConnected: vi.fn(() => connected$.asObservable()),
      onMessage: vi.fn(() => messages$.asObservable()),
    };

    TestBed.configureTestingModule({
      providers: [
        NotificationsEffects,
        provideMockActions(() => actions$ as Observable<any>),
        provideMockStore({
          selectors: [
            { selector: selectIsAuthenticated, value: false },
            { selector: selectCurrentUser, value: null },
            { selector: selectActiveNotificationUserId, value: null },
          ],
        }),
        { provide: NotificationService, useValue: notificationService },
        { provide: WebSocketService, useValue: webSocketService },
      ],
    });

    effects = TestBed.inject(NotificationsEffects);
    store = TestBed.inject(MockStore);
  });

  it('syncs session start/end from authenticated user', () => {
    const results: any[] = [];
    effects.syncSession$.subscribe((a) => results.push(a));

    store.overrideSelector(selectIsAuthenticated, true);
    store.overrideSelector(selectCurrentUser, { id: 'a' } as any);
    store.refreshState();
    expect(results[results.length - 1]).toEqual(NotificationsActions.sessionStarted({ userId: 'a' }));

    store.overrideSelector(selectIsAuthenticated, false);
    store.overrideSelector(selectCurrentUser, null);
    store.refreshState();
    expect(results[results.length - 1]).toEqual(NotificationsActions.sessionEnded());
  });

  it('connects on session start and disconnects on session end', () => {
    effects.connectOnSessionStart$.subscribe();
    effects.disconnectOnSessionEnd$.subscribe();

    actions$.next(NotificationsActions.sessionStarted({ userId: 'a' }));
    expect(webSocketService.connect).toHaveBeenCalledTimes(1);

    actions$.next(NotificationsActions.sessionEnded());
    expect(webSocketService.disconnect).toHaveBeenCalledTimes(1);
  });

  it('loads notifications on session start and websocket reconnect', () => {
    const startResults: any[] = [];
    const reconnectResults: any[] = [];
    effects.loadOnSessionStart$.subscribe((a) => startResults.push(a));
    effects.loadOnReconnect$.subscribe((a) => reconnectResults.push(a));

    actions$.next(NotificationsActions.sessionStarted({ userId: 'a' }));
    expect(startResults).toEqual([NotificationsActions.loadRequested({ userId: 'a' })]);

    store.overrideSelector(selectActiveNotificationUserId, 'a');
    store.refreshState();
    connected$.next();
    expect(reconnectResults).toEqual([NotificationsActions.loadRequested({ userId: 'a' })]);
  });

  it('loads notifications successfully and reports failure', () => {
    const results: any[] = [];
    effects.load$.subscribe((a) => results.push(a));

    notificationService.getNotifications.mockReturnValue(of([n()]));
    actions$.next(NotificationsActions.loadRequested({ userId: 'a' }));
    expect(results[0]).toEqual(NotificationsActions.loadSucceeded({ userId: 'a', notifications: [n()] }));

    notificationService.getNotifications.mockReturnValue(throwError(() => new Error('offline')));
    actions$.next(NotificationsActions.loadRequested({ userId: 'a' }));
    expect(results[1].type).toBe(NotificationsActions.loadFailed.type);
    expect(results[1].userId).toBe('a');
  });

  it('maps realtime websocket messages to actions', () => {
    const results: any[] = [];
    effects.realtimeMessages$.subscribe((a) => results.push(a));

    messages$.next(n({ id: 'live' }));
    expect(results).toEqual([
      NotificationsActions.realtimeMessageReceived({ notification: n({ id: 'live' }) }),
    ]);
  });

  it('marks notification as read with persisted response', () => {
    const results: any[] = [];
    effects.markAsRead$.subscribe((a) => results.push(a));

    notificationService.markAsRead.mockReturnValue(of(n({ isRead: true })));
    actions$.next(NotificationsActions.markAsReadRequested({ id: '1' }));
    expect(results[0]).toEqual(
      NotificationsActions.markAsReadSucceeded({ notification: n({ isRead: true }) }),
    );

    notificationService.markAsRead.mockReturnValue(throwError(() => new Error('fail')));
    actions$.next(NotificationsActions.markAsReadRequested({ id: '1' }));
    expect(results[1].type).toBe(NotificationsActions.markAsReadFailed.type);
    expect(results[1].id).toBe('1');
  });

  it('marks all as read and triggers recovery refresh on failure', () => {
    const markAllResults: any[] = [];
    const recoveryResults: any[] = [];
    effects.markAllAsRead$.subscribe((a) => markAllResults.push(a));
    effects.recoverMarkAllAsRead$.subscribe((a) => recoveryResults.push(a));

    notificationService.markAllAsRead.mockReturnValue(of([n({ isRead: true })]));
    actions$.next(NotificationsActions.markAllAsReadRequested());
    expect(markAllResults[0]).toEqual(
      NotificationsActions.markAllAsReadSucceeded({ notifications: [n({ isRead: true })] }),
    );

    notificationService.markAllAsRead.mockReturnValue(throwError(() => new Error('partial')));
    actions$.next(NotificationsActions.markAllAsReadRequested());
    expect(markAllResults[1].type).toBe(NotificationsActions.markAllAsReadFailed.type);

    store.overrideSelector(selectActiveNotificationUserId, 'a');
    store.refreshState();
    actions$.next(NotificationsActions.markAllAsReadFailed({ error: 'partial' }));
    expect(recoveryResults).toContainEqual(NotificationsActions.loadRequested({ userId: 'a' }));
  });
});
