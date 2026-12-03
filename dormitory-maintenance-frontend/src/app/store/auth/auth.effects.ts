import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { catchError, exhaustMap, filter, map, tap, withLatestFrom } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { AuthActions } from './auth.actions';
import { Router } from '@angular/router';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { selectIsAuthenticated } from './auth.selectors';
import { ReportsActions } from '@store/reports/reports.actions';
import { SuppliesActions } from '@store/supplies/supplies.actions';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly store = inject(Store);

  sessionRestoreRequested$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.sessionRestoreRequested),
      exhaustMap(() => {
        const token = this.authService.getAccessToken();
        if (token) {
          return this.authService.getCurrentUser().pipe(
            map((user) => AuthActions.sessionRestoreSucceeded({ user })),
            catchError((error) => {
              this.authService.setAccessToken(null);
              return of(
                AuthActions.sessionRestoreFailed({
                  error: getHttpErrorMessage(error, 'Failed to restore session'),
                }),
              );
            }),
          );
        }

        return this.authService.refreshToken().pipe(
          map((response) => AuthActions.sessionRestoreSucceeded({ user: response.user })),
          catchError(() => {
            this.authService.setAccessToken(null);
            return of(AuthActions.sessionRestoreNoSession());
          }),
        );
      }),
    ),
  );

  crossTabSessionEvents$ = createEffect(() =>
    this.authService.sessionEvents$.pipe(
      map((event) => AuthActions.crossTabSessionEventReceived({ event })),
    ),
  );

  handleCrossTabLogout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.crossTabSessionEventReceived),
      filter(({ event }) => event === 'logout'),
      tap(() => this.authService.setAccessToken(null)),
      map(() => AuthActions.logoutSuccess()),
    ),
  );

  handleCrossTabLogin$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.crossTabSessionEventReceived),
      filter(({ event }) => event === 'login'),
      withLatestFrom(this.store.select(selectIsAuthenticated)),
      filter(([, isAuthenticated]) => !isAuthenticated && !this.authService.getAccessToken()),
      exhaustMap(() =>
        this.authService.refreshToken().pipe(
          map((response) => AuthActions.sessionRestoreSucceeded({ user: response.user })),
          catchError(() => {
            this.authService.setAccessToken(null);
            return of(AuthActions.sessionRestoreNoSession());
          }),
        ),
      ),
    ),
  );

  login$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.login),
      exhaustMap(({ credentials }) =>
        this.authService.login(credentials).pipe(
          map((response) => AuthActions.loginSuccess({ user: response.user })),
          catchError((error) =>
            of(
              AuthActions.loginFailure({
                error: getHttpErrorMessage(error, 'Login failed'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loginSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.loginSuccess),
        tap(({ user }) => {
          this.navigateToRole(user.role);
        }),
      ),
    { dispatch: false },
  );

  activateAccount$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.activateAccount),
      exhaustMap(({ request }) =>
        this.authService.activate(request).pipe(
          map(() => AuthActions.activateAccountSuccess()),
          catchError((error) =>
            of(
              AuthActions.activateAccountFailure({
                error: getHttpErrorMessage(error, 'Could not activate the account'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  activateAccountSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.activateAccountSuccess),
        tap(() => this.router.navigate(['/auth/login'], { queryParams: { activated: 'true' } })),
      ),
    { dispatch: false },
  );

  crossTabLoginSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.sessionRestoreSucceeded),
        tap(({ user }) => {
          if (this.router.url.startsWith('/auth/login')) {
            this.navigateToRole(user.role);
          }
        }),
      ),
    { dispatch: false },
  );

  logout$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.logout),
      exhaustMap(() =>
        this.authService.logout().pipe(
          map(() => AuthActions.logoutSuccess()),
          catchError(() => of(AuthActions.logoutSuccess())),
        ),
      ),
    ),
  );

  logoutSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.logoutSuccess),
        tap(() => {
          this.router.navigate(['/auth/login']);
        }),
      ),
    { dispatch: false },
  );

  loadCurrentUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.loadCurrentUser),
      exhaustMap(() =>
        this.authService.getCurrentUser().pipe(
          map((user) => AuthActions.loadCurrentUserSuccess({ user })),
          catchError((error) => {
            this.authService.setAccessToken(null);
            return of(
              AuthActions.loadCurrentUserFailure({
                error: getHttpErrorMessage(error, 'Failed to load current user'),
              }),
            );
          }),
        ),
      ),
    ),
  );

  resetReportsOnSessionBoundary$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        AuthActions.loginSuccess,
        AuthActions.sessionRestoreSucceeded,
        AuthActions.logoutSuccess,
        AuthActions.sessionRestoreNoSession,
        AuthActions.sessionRestoreFailed,
      ),
      map(() => ReportsActions.resetReports()),
    ),
  );

  resetSuppliesOnSessionBoundary$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        AuthActions.loginSuccess,
        AuthActions.sessionRestoreSucceeded,
        AuthActions.logoutSuccess,
        AuthActions.sessionRestoreNoSession,
        AuthActions.sessionRestoreFailed,
      ),
      map(() => SuppliesActions.resetSupplies()),
    ),
  );

  private navigateToRole(role: 'admin' | 'janitor' | 'student'): void {
    this.router.navigate([`/${role}`]);
  }
}
