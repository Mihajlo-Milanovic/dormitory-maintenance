import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, exhaustMap, map, tap } from 'rxjs/operators';
import { AuthService } from '@services/auth.service';
import { AuthActions } from '@store/actions/auth.actions';
import { Router } from '@angular/router';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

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
        tap((response) => {
          switch (response.user.role) {
            case 'admin':
              this.router.navigate(['/admin']);
              break;
            case 'janitor':
              this.router.navigate(['/janitor']);
              break;
            case 'student':
              this.router.navigate(['/student']);
              break;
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
}
