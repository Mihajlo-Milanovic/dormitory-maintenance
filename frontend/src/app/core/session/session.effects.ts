import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import type { Me } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, exhaustMap, from, map, of, switchMap, tap, withLatestFrom } from 'rxjs';
import { apiError, errorText } from '../api-error';
import { LanguageService } from '../language.service';
import { SessionActions } from './session.actions';
import { selectUser } from './session.selectors';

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

export const changeLanguage = createEffect(
  (actions = inject(Actions), http = inject(HttpClient), language = inject(LanguageService)) =>
    actions.pipe(
      ofType(SessionActions.changeLanguage),
      switchMap(({ locale }) =>
        // The page changes first, so that the user does not wait for the server.
        from(language.use(locale)).pipe(
          switchMap(() => http.patch<Me>('/api/me', { preferredLocale: locale })),
          map((user) => SessionActions.languageChanged({ user })),
          catchError((error: unknown) =>
            of(SessionActions.changeLanguageFailed({ error: errorText(error) })),
          ),
        ),
      ),
    ),
  { functional: true },
);

/** The language was not saved, so the page goes back to the saved one. */
export const restoreLanguage = createEffect(
  (actions = inject(Actions), store = inject(Store), language = inject(LanguageService)) =>
    actions.pipe(
      ofType(SessionActions.changeLanguageFailed),
      withLatestFrom(store.select(selectUser)),
      switchMap(async ([, user]) => {
        if (user) {
          await language.use(user.preferredLocale);
        }
      }),
    ),
  { functional: true, dispatch: false },
);

export const showError = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    actions.pipe(
      ofType(SessionActions.logOutFailed, SessionActions.changeLanguageFailed),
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
