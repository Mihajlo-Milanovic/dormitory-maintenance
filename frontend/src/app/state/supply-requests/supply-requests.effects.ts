import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import type { SupplyRequestInList } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import {
  catchError,
  exhaustMap,
  filter,
  map,
  merge,
  of,
  switchMap,
  tap,
  withLatestFrom,
  type Observable,
} from 'rxjs';
import { errorText } from '../../core/api-error';
import { whileLoggedIn } from '../../core/session/while-logged-in';
import { SupplyRequestsActions } from './supply-requests.actions';
import { SupplyRequestsApi } from './supply-requests.api';
import { selectSupplyQuery } from './supply-requests.selectors';

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(SupplyRequestsApi)) =>
    actions.pipe(
      ofType(SupplyRequestsActions.loadList),
      // Only the answer to the newest query counts.
      switchMap(({ query }) =>
        api.list(query).pipe(
          map((list) => SupplyRequestsActions.listLoaded({ list })),
          catchError((error: unknown) =>
            of(SupplyRequestsActions.loadListFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

type Change = ReturnType<
  | typeof SupplyRequestsActions.order
  | typeof SupplyRequestsActions.deliver
  | typeof SupplyRequestsActions.reject
>;

function request(api: SupplyRequestsApi, action: Change): Observable<SupplyRequestInList> {
  switch (action.type) {
    case SupplyRequestsActions.order.type:
      return api.order(action.id, { expectedAt: action.expectedAt });
    case SupplyRequestsActions.deliver.type:
      return api.deliver(action.id);
    case SupplyRequestsActions.reject.type:
      return api.reject(action.id, { reason: action.reason });
  }
}

export const change = createEffect(
  (actions = inject(Actions), api = inject(SupplyRequestsApi)) =>
    actions.pipe(
      ofType(
        SupplyRequestsActions.order,
        SupplyRequestsActions.deliver,
        SupplyRequestsActions.reject,
      ),
      exhaustMap((action) =>
        request(api, action).pipe(
          map((request) => SupplyRequestsActions.changed({ request })),
          catchError((error: unknown) =>
            of(
              SupplyRequestsActions.changeFailed({
                error: errorText(error),
                outdated: error instanceof HttpErrorResponse && [404, 409].includes(error.status),
              }),
            ),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

/** A closed request leaves the list, and an ordered one moves to another place. */
export const reloadList = createEffect(
  (actions = inject(Actions), store = inject(Store)) =>
    merge(
      actions.pipe(ofType(SupplyRequestsActions.reloadList, SupplyRequestsActions.changed)),
      actions.pipe(
        ofType(SupplyRequestsActions.changeFailed),
        filter(({ outdated }) => outdated),
      ),
    ).pipe(
      withLatestFrom(store.select(selectSupplyQuery)),
      map(([, query]) => query),
      filter((query) => query !== null),
      map((query) => SupplyRequestsActions.loadList({ query })),
    ),
  { functional: true },
);

export const showResult = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    merge(
      actions.pipe(
        ofType(SupplyRequestsActions.changed),
        map(() => ({ key: 'supplies.saved', params: {} })),
      ),
      actions.pipe(
        ofType(SupplyRequestsActions.changeFailed),
        map(({ error }) => error),
      ),
    ).pipe(
      tap(({ key, params }) =>
        snackBar.open(transloco.translate(key, params), undefined, { duration: 8000 }),
      ),
    ),
  { functional: true, dispatch: false },
);
