import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import type { Me } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, switchMap, tap } from 'rxjs';
import { apiError, errorText } from '../api-error';
import { LanguageService } from '../language.service';
import { SessionActions } from './session.actions';

export const load = createEffect(
  (actions = inject(Actions), http = inject(HttpClient)) =>
    actions.pipe(
      ofType(SessionActions.load),
      switchMap(() =>
        http.get<Me>('/api/me').pipe(
          map((user) => SessionActions.loadSucceeded({ user })),
          catchError((error: unknown) =>
            of(
              apiError(error)?.code === 'NOT_LOGGED_IN'
                ? SessionActions.noUser()
                : SessionActions.loadFailed(),
            ),
          ),
        ),
      ),
    ),
  { functional: true },
);

export const logOut = createEffect(
  (actions = inject(Actions), http = inject(HttpClient)) =>
    actions.pipe(
      ofType(SessionActions.logOut),
      exhaustMap(() =>
        http.post('/api/auth/logout', {}).pipe(
          map(() => SessionActions.ended()),
          catchError((error: unknown) =>
            of(
              apiError(error)?.code === 'NOT_LOGGED_IN'
                ? SessionActions.ended()
                : SessionActions.logOutFailed({ error: errorText(error) }),
            ),
          ),
        ),
      ),
    ),
  { functional: true },
);

export const showLogOutError = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    actions.pipe(
      ofType(SessionActions.logOutFailed),
      tap(({ error }) =>
        snackBar.open(transloco.translate(error.key, error.params), undefined, { duration: 6000 }),
      ),
    ),
  { functional: true, dispatch: false },
);

export const useLanguageOfUser = createEffect(
  (actions = inject(Actions), language = inject(LanguageService)) =>
    actions.pipe(
      ofType(SessionActions.loadSucceeded, SessionActions.loggedIn),
      switchMap(({ user }) =>
        language.use(user.preferredLocale).catch((error: unknown) => {
          console.error('The language could not be changed.', error);
        }),
      ),
    ),
  { functional: true, dispatch: false },
);

export const openHome = createEffect(
  (actions = inject(Actions), router = inject(Router)) =>
    actions.pipe(
      ofType(SessionActions.loggedIn),
      tap(() => void router.navigateByUrl('/')),
    ),
  { functional: true, dispatch: false },
);

export const openLogin = createEffect(
  (actions = inject(Actions), router = inject(Router)) =>
    actions.pipe(
      ofType(SessionActions.ended),
      tap(() => void router.navigateByUrl('/login')),
    ),
  { functional: true, dispatch: false },
);
