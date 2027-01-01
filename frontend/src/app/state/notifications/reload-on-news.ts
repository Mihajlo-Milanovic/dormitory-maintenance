import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Actions, ofType } from '@ngrx/effects';
import { NotificationsActions } from './notifications.actions';

/**
 * Runs when a notification arrives and when the connection is restored, while the page is open. For
 * pages that only show data. Forms must not use it, because the user would lose what they typed.
 */
export function reloadOnNews(reload: () => void): void {
  inject(Actions)
    .pipe(
      ofType(NotificationsActions.received, NotificationsActions.reconnected),
      takeUntilDestroyed(),
    )
    .subscribe(reload);
}
