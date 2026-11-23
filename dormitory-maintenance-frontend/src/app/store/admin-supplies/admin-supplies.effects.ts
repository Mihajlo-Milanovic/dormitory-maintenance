import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, map } from 'rxjs/operators';
import { AdminService } from '@services/admin.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { AdminSuppliesActions } from './admin-supplies.actions';

@Injectable()
export class AdminSuppliesEffects {
  private readonly actions$ = inject(Actions);
  private readonly adminService = inject(AdminService);

  loadSupplyRequests$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminSuppliesActions.loadSupplyRequests),
      exhaustMap(() =>
        this.adminService.getSupplyRequests().pipe(
          map((requests) => AdminSuppliesActions.loadSupplyRequestsSuccess({ requests })),
          catchError((error) =>
            of(
              AdminSuppliesActions.loadSupplyRequestsFailure({
                error: getHttpErrorMessage(error, 'Failed to load supply requests.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  updateSupplyRequest$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminSuppliesActions.updateSupplyRequest),
      concatMap(({ id, payload }) =>
        this.adminService.updateSupplyRequest(id, payload).pipe(
          map((request) => AdminSuppliesActions.updateSupplyRequestSuccess({ request })),
          catchError((error) =>
            of(
              AdminSuppliesActions.updateSupplyRequestFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to update supply request.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
