import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { JanitorsService } from '@services/janitors.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { JanitorsActions } from './janitors.actions';

@Injectable()
export class JanitorsEffects {
  private readonly actions$ = inject(Actions);
  private readonly janitorsService = inject(JanitorsService);

  loadJanitors$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorsActions.loadJanitors),
      switchMap(({ filters }) =>
        this.janitorsService.getJanitors(filters ?? {}).pipe(
          map((janitors) => JanitorsActions.loadJanitorsSuccess({ janitors })),
          catchError((error) =>
            of(
              JanitorsActions.loadJanitorsFailure({
                error: getHttpErrorMessage(error, 'Failed to load janitors.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
