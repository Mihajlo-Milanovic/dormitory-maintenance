import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { ROLES, type Me, type Role } from '@dormitory/shared';
import { Store } from '@ngrx/store';
import { filter, map, take, type Observable } from 'rxjs';
import { selectSession } from './session/session.selectors';

/**
 * For pages that need a login, optionally only for some roles. This is only for convenience. What
 * protects the data is the access check on the server.
 */
export function loggedIn(roles: readonly Role[] = ROLES): CanActivateFn {
  return () => {
    const router = inject(Router);
    return currentUser().pipe(
      map((user) => {
        if (!user) {
          return router.createUrlTree(['/login']);
        }
        return roles.includes(user.role) || router.createUrlTree(['/']);
      }),
    );
  };
}

/** For the login page. */
export const visitorOnly: CanActivateFn = () => {
  const router = inject(Router);
  return currentUser().pipe(map((user) => !user || router.createUrlTree(['/'])));
};

/** Waits until the server has answered who is logged in. */
function currentUser(): Observable<Me | null> {
  return inject(Store)
    .select(selectSession)
    .pipe(
      filter(({ status }) => status === 'ready'),
      take(1),
      map(({ user }) => user),
    );
}
