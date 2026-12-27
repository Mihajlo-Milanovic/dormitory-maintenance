import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, switchMap, tap } from 'rxjs';
import { errorText, serverError } from '../../core/api-error';
import { whileLoggedIn } from '../../core/session/while-logged-in';
import { RoomsActions } from './rooms.actions';
import { RoomsApi } from './rooms.api';

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(RoomsApi)) =>
    actions.pipe(
      ofType(RoomsActions.loadList),
      switchMap(() =>
        api.list().pipe(
          map((rooms) => RoomsActions.listLoaded({ rooms })),
          catchError((error: unknown) =>
            of(RoomsActions.loadListFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const loadRoom = createEffect(
  (actions = inject(Actions), api = inject(RoomsApi)) =>
    actions.pipe(
      ofType(RoomsActions.loadRoom),
      switchMap(({ id }) =>
        api.get(id).pipe(
          map((room) => RoomsActions.roomLoaded({ room })),
          catchError((error: unknown) =>
            of(RoomsActions.loadRoomFailed({ error: errorText(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

export const save = createEffect(
  (actions = inject(Actions), api = inject(RoomsApi)) =>
    actions.pipe(
      ofType(RoomsActions.create, RoomsActions.update),
      exhaustMap((action) =>
        (action.type === RoomsActions.create.type
          ? api.create(action.data)
          : api.update(action.id, action.data)
        ).pipe(
          map((room) => RoomsActions.saved({ room })),
          catchError((error: unknown) =>
            of(RoomsActions.saveFailed({ error: serverError(error) })),
          ),
          whileLoggedIn(actions),
        ),
      ),
    ),
  { functional: true },
);

/** The form is left out of the history, so that Back does not open it again. */
export const openSaved = createEffect(
  (
    actions = inject(Actions),
    router = inject(Router),
    transloco = inject(TranslocoService),
    snackBar = inject(MatSnackBar),
  ) =>
    actions.pipe(
      ofType(RoomsActions.saved),
      tap(({ room }) => {
        void router.navigate(['/rooms', room.id], { replaceUrl: true });
        snackBar.open(transloco.translate('rooms.saved'), undefined, { duration: 6000 });
      }),
    ),
  { functional: true, dispatch: false },
);
