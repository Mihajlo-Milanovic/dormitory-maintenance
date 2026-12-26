import { ofType } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { takeUntil, type MonoTypeOperatorFunction, type Observable } from 'rxjs';
import { SessionActions } from './session.actions';

/**
 * Ignores answers that arrive after the session has ended. Otherwise they would put data back into
 * the state that was just cleared for the next person on the device.
 */
export function whileLoggedIn<Value>(
  actions: Observable<unknown>,
): MonoTypeOperatorFunction<Value> {
  return takeUntil((actions as Observable<Action>).pipe(ofType(SessionActions.ended)));
}
