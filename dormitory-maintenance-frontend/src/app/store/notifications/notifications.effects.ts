import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { catchError, distinctUntilChanged, filter, map, mergeMap, switchMap, tap } from 'rxjs/operators';
import { NotificationService } from '@services/notification.service';
import { WebSocketService } from '@services/websocket.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { selectCurrentUser, selectIsAuthenticated } from '@store/auth/auth.selectors';
import { NotificationsActions } from './notifications.actions';
import { selectActiveNotificationUserId } from './notifications.selectors';

@Injectable()
export class NotificationsEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly notificationService = inject(NotificationService);
  private readonly webSocketService = inject(WebSocketService);

  syncSession$ = createEffect(() =>
    this.store.select(selectIsAuthenticated).pipe(
      switchMap((isAuthenticated) =>
        isAuthenticated ? this.store.select(selectCurrentUser) : of(null),
      ),
      map((user) => (user?.id ? user.id : null)),
      distinctUntilChanged(),
      map((userId) =>
        userId
          ? NotificationsActions.sessionStarted({ userId })
          : NotificationsActions.sessionEnded(),
      ),
    ),
  );

  connectOnSessionStart$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(NotificationsActions.sessionStarted),
        tap(() => this.webSocketService.connect()),
      ),
    { dispatch: false },
  );

  disconnectOnSessionEnd$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(NotificationsActions.sessionEnded),
        tap(() => this.webSocketService.disconnect()),
      ),
    { dispatch: false },
  );

  loadOnSessionStart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(NotificationsActions.sessionStarted),
      map(({ userId }) => NotificationsActions.loadRequested({ userId })),
    ),
  );

  loadOnReconnect$ = createEffect(() =>
    this.webSocketService.onConnected().pipe(
      switchMap(() => this.store.select(selectActiveNotificationUserId)),
      filter((userId): userId is string => !!userId),
      map((userId) => NotificationsActions.loadRequested({ userId })),
    ),
  );

  load$ = createEffect(() =>
    this.actions$.pipe(
      ofType(NotificationsActions.loadRequested),
      mergeMap(({ userId }) =>
        this.notificationService.getNotifications().pipe(
          map((notifications) => NotificationsActions.loadSucceeded({ userId, notifications })),
          catchError((error) =>
            of(
              NotificationsActions.loadFailed({
                userId,
                error: getHttpErrorMessage(error, 'Failed to load notifications'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  realtimeMessages$ = createEffect(() =>
    this.webSocketService.onMessage().pipe(
      map((notification) => NotificationsActions.realtimeMessageReceived({ notification })),
    ),
  );

  markAsRead$ = createEffect(() =>
    this.actions$.pipe(
      ofType(NotificationsActions.markAsReadRequested),
      mergeMap(({ id }) =>
        this.notificationService.markAsRead(id).pipe(
          map((notification) => NotificationsActions.markAsReadSucceeded({ notification })),
          catchError((error) =>
            of(
              NotificationsActions.markAsReadFailed({
                id,
                error: getHttpErrorMessage(error, 'Failed to mark notification as read'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  markAllAsRead$ = createEffect(() =>
    this.actions$.pipe(
      ofType(NotificationsActions.markAllAsReadRequested),
      switchMap(() =>
        this.notificationService.markAllAsRead().pipe(
          map((notifications) => NotificationsActions.markAllAsReadSucceeded({ notifications })),
          catchError((error) =>
            of(
              NotificationsActions.markAllAsReadFailed({
                error: getHttpErrorMessage(error, 'Failed to mark all notifications as read'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  recoverMarkAllAsRead$ = createEffect(() =>
    this.actions$.pipe(
      ofType(NotificationsActions.markAllAsReadFailed),
      switchMap(() => this.store.select(selectActiveNotificationUserId)),
      filter((userId): userId is string => !!userId),
      map((userId) => NotificationsActions.loadRequested({ userId })),
    ),
  );
}
