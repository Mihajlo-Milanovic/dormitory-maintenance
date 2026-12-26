import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import {
  catchError,
  exhaustMap,
  map,
  merge,
  of,
  switchMap,
  takeUntil,
  tap,
  type MonoTypeOperatorFunction,
  type Observable,
} from 'rxjs';
import { errorText, serverError } from '../../core/api-error';
import { SessionActions } from '../../core/session/session.actions';
import { AccountsActions } from './accounts.actions';
import { AccountsApi } from './accounts.api';

/**
 * Ignores answers that arrive after the session has ended. Otherwise they would put accounts back
 * into the state that was just cleared for the next person on the device.
 */
function whileLoggedIn<Value>(actions: Observable<unknown>): MonoTypeOperatorFunction<Value> {
  return takeUntil((actions as Observable<Action>).pipe(ofType(SessionActions.ended)));
}

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.loadList),
      // Only the answer to the newest query counts.
      switchMap(({ query }) =>
        api.list(query).pipe(
          map((list) => AccountsActions.listLoaded({ list })),
          catchError((error: unknown) =>
            of(AccountsActions.loadListFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const loadAccount = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.loadAccount),
      switchMap(({ id }) =>
        api.get(id).pipe(
          map((account) => AccountsActions.accountLoaded({ account })),
          catchError((error: unknown) =>
            of(AccountsActions.loadAccountFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const save = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.create, AccountsActions.update),
      exhaustMap((action) =>
        (action.type === AccountsActions.create.type
          ? api.create(action.data)
          : api.update(action.id, action.data)
        ).pipe(
          map((result) => AccountsActions.saved({ result })),
          catchError((error: unknown) =>
            of(AccountsActions.saveFailed({ error: serverError(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const changeStatus = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.deactivate, AccountsActions.reactivate),
      exhaustMap(({ type, id }) =>
        (type === AccountsActions.reactivate.type
          ? api.reactivate(id)
          : api.deactivate(id).pipe(map((account) => ({ account, emailSent: null })))
        ).pipe(
          map((result) => AccountsActions.statusChanged({ result })),
          catchError((error: unknown) =>
            of(AccountsActions.changeStatusFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

/** The form is left out of the history, so that Back does not open it again. */
export const openSaved = createEffect(
  (actions = inject(Actions), router = inject(Router)) =>
    actions.pipe(
      ofType(AccountsActions.saved),
      tap(({ result }) => {
        void router.navigate(['/accounts', result.account.id], { replaceUrl: true });
      }),
    ),
  { functional: true, dispatch: false },
);

/** Says what happened, including whether the activation link was sent. */
export const showResult = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    merge(
      actions.pipe(
        ofType(AccountsActions.saved, AccountsActions.statusChanged),
        map(({ result: { account, emailSent } }) => ({
          key:
            emailSent === null
              ? 'accounts.changed'
              : `accounts.${emailSent ? 'linkSent' : 'linkNotSent'}`,
          params: { email: account.email },
        })),
      ),
      actions.pipe(
        ofType(AccountsActions.changeStatusFailed),
        map(({ error }) => error),
      ),
    ).pipe(
      tap(({ key, params }) =>
        snackBar.open(transloco.translate(key, params), undefined, { duration: 8000 }),
      ),
    ),
  { functional: true, dispatch: false },
);
