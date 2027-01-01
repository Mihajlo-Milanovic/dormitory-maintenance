import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import type { ReportDetails } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import {
  catchError,
  exhaustMap,
  filter,
  map,
  merge,
  of,
  switchMap,
  tap,
  type Observable,
} from 'rxjs';
import { apiError, errorText, serverError } from '../../core/api-error';
import { whileLoggedIn } from '../../core/session/while-logged-in';
import { ReportsActions } from './reports.actions';
import { ReportsApi } from './reports.api';

/** The page shows an old state: someone has changed the report, or it can no longer be opened. */
function isOutdated(error: unknown): boolean {
  return error instanceof HttpErrorResponse && [404, 409].includes(error.status);
}

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(ReportsApi)) =>
    actions.pipe(
      ofType(ReportsActions.loadList),
      // Only the answer to the newest query counts.
      switchMap(({ query }) =>
        api.list(query).pipe(
          map((list) => ReportsActions.listLoaded({ list })),
          catchError((error: unknown) =>
            of(ReportsActions.loadListFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const loadReport = createEffect(
  (actions = inject(Actions), api = inject(ReportsApi)) =>
    actions.pipe(
      ofType(ReportsActions.loadReport),
      switchMap(({ id }) =>
        api.get(id).pipe(
          map((report) => ReportsActions.reportLoaded({ report })),
          catchError((error: unknown) =>
            of(ReportsActions.loadReportFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const loadJanitors = createEffect(
  (actions = inject(Actions), api = inject(ReportsApi)) =>
    actions.pipe(
      ofType(ReportsActions.loadJanitors),
      switchMap(({ id }) =>
        api.janitors(id).pipe(
          map((janitors) => ReportsActions.janitorsLoaded({ janitors })),
          catchError((error: unknown) =>
            of(
              ReportsActions.loadJanitorsFailed({
                id,
                error: errorText(error),
                outdated: isOutdated(error),
              }),
            ),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

type Form = ReturnType<
  | typeof ReportsActions.create
  | typeof ReportsActions.update
  | typeof ReportsActions.requestSupplies
>;

function saving(api: ReportsApi, action: Form): Observable<ReportDetails> {
  switch (action.type) {
    case ReportsActions.create.type:
      return api.create(action.data);
    case ReportsActions.update.type:
      return api.update(action.id, action.data);
    case ReportsActions.requestSupplies.type:
      return api.requestSupplies(action.id, action.data);
  }
}

export const save = createEffect(
  (actions = inject(Actions), api = inject(ReportsApi)) =>
    actions.pipe(
      ofType(ReportsActions.create, ReportsActions.update, ReportsActions.requestSupplies),
      exhaustMap((action) =>
        saving(api, action).pipe(
          map((report) => ReportsActions.saved({ report })),
          catchError((error: unknown) =>
            of(
              action.type !== ReportsActions.create.type && isOutdated(error)
                ? ReportsActions.editRefused({ id: action.id, error: errorText(error) })
                : ReportsActions.saveFailed({ error: serverError(error) }),
            ),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

type Change = ReturnType<
  | typeof ReportsActions.cancel
  | typeof ReportsActions.changeSeverity
  | typeof ReportsActions.changeCategory
  | typeof ReportsActions.accept
  | typeof ReportsActions.start
  | typeof ReportsActions.finish
  | typeof ReportsActions.setEstimate
  | typeof ReportsActions.assign
>;

function request(api: ReportsApi, action: Change): Observable<ReportDetails> {
  const { id, comment } = action;
  switch (action.type) {
    case ReportsActions.cancel.type:
      return api.cancel(id, { comment });
    case ReportsActions.changeSeverity.type:
      return api.changeSeverity(id, { severity: action.severity, comment });
    case ReportsActions.changeCategory.type:
      return api.changeCategory(id, { category: action.category, comment });
    case ReportsActions.accept.type:
      return api.accept(id, { comment });
    case ReportsActions.start.type:
      return api.start(id, { comment });
    case ReportsActions.finish.type:
      return api.finish(id, { comment });
    case ReportsActions.setEstimate.type:
      return api.setEstimate(id, { value: action.value, unit: action.unit, comment });
    case ReportsActions.assign.type: {
      const { janitorId, currentJanitorId } = action;
      return api.assign(id, { janitorId, currentJanitorId, comment });
    }
  }
}

export const change = createEffect(
  (actions = inject(Actions), api = inject(ReportsApi)) =>
    actions.pipe(
      ofType(
        ReportsActions.cancel,
        ReportsActions.changeSeverity,
        ReportsActions.changeCategory,
        ReportsActions.accept,
        ReportsActions.start,
        ReportsActions.finish,
        ReportsActions.setEstimate,
        ReportsActions.assign,
      ),
      exhaustMap((action) =>
        request(api, action).pipe(
          map((report) => ReportsActions.changed({ report })),
          catchError((error: unknown) =>
            of(
              apiError(error)?.code === 'REPORT_TAKEN'
                ? ReportsActions.jobTaken({ error: errorText(error) })
                : ReportsActions.changeFailed({
                    id: action.id,
                    error: errorText(error),
                    outdated: isOutdated(error),
                  }),
            ),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

/** The reason of the refusal is shown together with the current state. */
export const reloadOutdated = createEffect(
  (actions = inject(Actions)) =>
    actions.pipe(
      ofType(ReportsActions.changeFailed, ReportsActions.loadJanitorsFailed),
      filter(({ outdated }) => outdated),
      map(({ id }) => ReportsActions.loadReport({ id })),
    ),
  { functional: true },
);

/** The janitor can no longer open the report, so Back does not lead to it. */
export const leaveTaken = createEffect(
  (actions = inject(Actions), router = inject(Router)) =>
    actions.pipe(
      ofType(ReportsActions.jobTaken),
      tap(() => {
        void router.navigate(['/jobs'], { queryParams: { view: 'waiting' }, replaceUrl: true });
      }),
    ),
  { functional: true, dispatch: false },
);

/** The form is left out of the history, so that Back does not open it again. */
export const openDetails = createEffect(
  (actions = inject(Actions), router = inject(Router)) =>
    actions.pipe(
      ofType(ReportsActions.saved, ReportsActions.editRefused),
      map((action) => (action.type === ReportsActions.saved.type ? action.report.id : action.id)),
      tap((id) => {
        void router.navigate(['/reports', id], { replaceUrl: true });
      }),
    ),
  { functional: true, dispatch: false },
);

export const showResult = createEffect(
  (
    actions = inject(Actions),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    merge(
      actions.pipe(
        ofType(ReportsActions.saved, ReportsActions.changed),
        map(() => ({ key: 'reports.saved', params: {} })),
      ),
      actions.pipe(
        ofType(ReportsActions.changeFailed, ReportsActions.editRefused, ReportsActions.jobTaken),
        map(({ error }) => error),
      ),
    ).pipe(
      tap(({ key, params }) =>
        snackBar.open(transloco.translate(key, params), undefined, { duration: 8000 }),
      ),
    ),
  { functional: true, dispatch: false },
);
