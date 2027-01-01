import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store, type Action } from '@ngrx/store';
import {
  catchError,
  EMPTY,
  exhaustMap,
  filter,
  map,
  mergeMap,
  of,
  switchMap,
  tap,
  withLatestFrom,
} from 'rxjs';
import { errorText } from '../../core/api-error';
import { LiveService, type LiveEvent } from '../../core/live.service';
import { SessionActions } from '../../core/session/session.actions';
import { whileLoggedIn } from '../../core/session/while-logged-in';
import { NotificationsActions } from './notifications.actions';
import { NotificationsApi } from './notifications.api';
import { selectNotifications } from './notifications.selectors';

function toAction(event: LiveEvent): Action {
  switch (event.type) {
    case 'connected':
      return event.again ? NotificationsActions.reconnected() : NotificationsActions.connected();
    case 'closed':
      return NotificationsActions.closed();
    case 'message':
      return NotificationsActions.received({ message: event.message });
  }
}

/** Connects when a user is logged in, and disconnects when the session ends. */
export const connect = createEffect(
  (actions = inject(Actions), live = inject(LiveService)) =>
    actions.pipe(
      ofType(SessionActions.loadSucceeded, SessionActions.loggedIn),
      switchMap(() =>
        live.open().pipe(
          map(toAction),
          catchError((error: unknown) => {
            // The application works without it. Notifications are then loaded with the pages.
            console.error('The live connection could not be started.', error);
            return EMPTY;
          }),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

/**
 * Loads after login, and again whenever something may have been missed. After the server has closed
 * the connection, the answer also shows whether the session has ended.
 */
export const loadMissed = createEffect(
  (actions = inject(Actions)) =>
    actions.pipe(
      ofType(
        SessionActions.loadSucceeded,
        SessionActions.loggedIn,
        NotificationsActions.connected,
        NotificationsActions.reconnected,
        NotificationsActions.closed,
      ),
      map(() => NotificationsActions.reload()),
    ),
  { functional: true },
);

/** An answer that is still on its way may not have the notification that has just arrived. */
export const loadAgain = createEffect(
  (actions = inject(Actions), store = inject(Store)) =>
    actions.pipe(
      ofType(NotificationsActions.received),
      withLatestFrom(store.select(selectNotifications)),
      filter(([, { loading, list }]) => loading || !list),
      map(() => NotificationsActions.reload()),
    ),
  { functional: true },
);

export const load = createEffect(
  (actions = inject(Actions), store = inject(Store), api = inject(NotificationsApi)) =>
    actions.pipe(
      ofType(NotificationsActions.load, NotificationsActions.reload),
      withLatestFrom(store.select(selectNotifications)),
      // Only the answer to the newest request counts.
      switchMap(([, { paging }]) =>
        api.list(paging).pipe(
          map((list) => NotificationsActions.loaded({ list })),
          catchError((error: unknown) =>
            of(NotificationsActions.loadFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const markAsRead = createEffect(
  (actions = inject(Actions), api = inject(NotificationsApi)) =>
    actions.pipe(
      ofType(NotificationsActions.markAsRead),
      mergeMap(({ id }) =>
        api.markAsRead(id).pipe(
          map(() => NotificationsActions.reload()),
          // The report is opened anyway, and the notification just stays unread.
          catchError(() => EMPTY),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const markAllAsRead = createEffect(
  (actions = inject(Actions), api = inject(NotificationsApi)) =>
    actions.pipe(
      ofType(NotificationsActions.markAllAsRead),
      exhaustMap(({ until }) =>
        api.markAllAsRead(until).pipe(
          map(() => NotificationsActions.reload()),
          catchError((error: unknown) =>
            of(NotificationsActions.markAllFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const showError = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    actions.pipe(
      ofType(NotificationsActions.markAllFailed),
      tap(({ error }) =>
        snackBar.open(transloco.translate(error.key, error.params), undefined, { duration: 8000 }),
      ),
    ),
  { functional: true, dispatch: false },
);
