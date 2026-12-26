import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { catchError, take, throwError } from 'rxjs';
import { apiError } from './api-error';
import { SessionActions } from './session/session.actions';
import { selectUser } from './session/session.selectors';

/**
 * Opens the login page when the session is no longer valid. If nobody was logged in, nothing
 * happens, so pages opened from an email stay open.
 */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(Store);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (apiError(error)?.code === 'NOT_LOGGED_IN') {
        store
          .select(selectUser)
          .pipe(take(1))
          .subscribe((user) => {
            if (user) {
              store.dispatch(SessionActions.ended());
            }
          });
      }
      return throwError(() => error);
    }),
  );
};
