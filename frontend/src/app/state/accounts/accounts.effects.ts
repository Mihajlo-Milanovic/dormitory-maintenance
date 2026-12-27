import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { IMPORT_MAX_BYTES, type AccountResult } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, merge, of, switchMap, tap, type Observable } from 'rxjs';
import { apiError, errorText, serverError } from '../../core/api-error';
import { whileLoggedIn } from '../../core/session/while-logged-in';
import { AccountsActions } from './accounts.actions';
import { AccountsApi } from './accounts.api';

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

type Change = ReturnType<
  | typeof AccountsActions.deactivate
  | typeof AccountsActions.reactivate
  | typeof AccountsActions.move
>;

function request(api: AccountsApi, action: Change): Observable<AccountResult> {
  if (action.type === AccountsActions.reactivate.type) {
    return api.reactivate(action.id, action.roomId);
  }
  const answer =
    action.type === AccountsActions.move.type
      ? api.move(action.id, { roomId: action.roomId })
      : api.deactivate(action.id);
  return answer.pipe(map((account) => ({ account, emailSent: null })));
}

export const change = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.deactivate, AccountsActions.reactivate, AccountsActions.move),
      exhaustMap((action) =>
        request(api, action).pipe(
          map((result) => AccountsActions.changed({ result })),
          catchError((error: unknown) =>
            of(AccountsActions.changeFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const importFile = createEffect(
  (actions = inject(Actions), api = inject(AccountsApi)) =>
    actions.pipe(
      ofType(AccountsActions.import),
      exhaustMap(({ file }) => {
        // Not sent at all, because a video chosen by mistake would take minutes.
        if (file.size > IMPORT_MAX_BYTES) {
          const text = { key: 'errors.IMPORT_INVALID', params: {} };
          const error = { row: null, column: null, code: 'FILE_TOO_LARGE' } as const;
          return of(AccountsActions.importFailed({ failure: { text, errors: [error] } }));
        }
        return api.import(file).pipe(
          map((result) => AccountsActions.imported({ result })),
          catchError((error: unknown) => {
            const body = apiError(error);
            const errors = body?.code === 'IMPORT_INVALID' ? body.details : [];
            return of(
              AccountsActions.importFailed({ failure: { text: errorText(error), errors } }),
            );
          }),
          whileLoggedIn(actions),
        );
      }),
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
        ofType(AccountsActions.saved, AccountsActions.changed),
        map(({ result: { account, emailSent } }) => ({
          key:
            emailSent === null
              ? 'accounts.changed'
              : `accounts.${emailSent ? 'linkSent' : 'linkNotSent'}`,
          params: { email: account.email },
        })),
      ),
      actions.pipe(
        ofType(AccountsActions.changeFailed),
        map(({ error }) => error),
      ),
    ).pipe(
      tap(({ key, params }) =>
        snackBar.open(transloco.translate(key, params), undefined, { duration: 8000 }),
      ),
    ),
  { functional: true, dispatch: false },
);
