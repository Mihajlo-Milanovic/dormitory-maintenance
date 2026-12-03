import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, filter, map, switchMap, take } from 'rxjs/operators';
import { SuppliesService } from '@services/supplies.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { ReportsActions } from '@store/reports/reports.actions';
import { selectReportById } from '@store/reports/reports.selectors';
import { SuppliesActions } from './supplies.actions';

@Injectable()
export class SuppliesEffects {
  private readonly actions$ = inject(Actions);
  private readonly suppliesService = inject(SuppliesService);
  private readonly store = inject(Store);

  loadSupplyRequests$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SuppliesActions.loadSupplyRequests),
      exhaustMap(() =>
        this.suppliesService.getSupplyRequests().pipe(
          map((requests) => SuppliesActions.loadSupplyRequestsSuccess({ requests })),
          catchError((error) =>
            of(
              SuppliesActions.loadSupplyRequestsFailure({
                error: getHttpErrorMessage(error, 'Failed to load supply requests.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  requestSupplies$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SuppliesActions.requestSupplies),
      concatMap(({ reportId, item, quantity, justification }) =>
        this.store.select(selectReportById(reportId)).pipe(
          take(1),
          switchMap((report) => {
            if (!report?.activeJobId) {
              return of(
                SuppliesActions.requestSuppliesFailure({
                  reportId,
                  error: 'This report has no active job for a supply request.',
                }),
              );
            }

            return this.suppliesService
              .requestSupplies(report.activeJobId, { item, quantity, justification })
              .pipe(
                map((created) =>
                  SuppliesActions.requestSuppliesSuccess({
                    supplyRequest: {
                      ...created,
                      reportId: created.reportId || reportId,
                      jobId: created.jobId ?? report.activeJobId,
                    },
                  }),
                ),
                catchError((error) =>
                  of(
                    SuppliesActions.requestSuppliesFailure({
                      reportId,
                      error: getHttpErrorMessage(error, 'Failed to request supplies.'),
                    }),
                  ),
                ),
              );
          }),
        ),
      ),
    ),
  );

  refreshReportAfterSupplyRequest$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SuppliesActions.requestSuppliesSuccess),
      map(({ supplyRequest }) => supplyRequest.reportId),
      filter((reportId): reportId is string => !!reportId),
      map((id) => ReportsActions.loadReport({ id })),
    ),
  );

  updateSupplyRequest$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SuppliesActions.updateSupplyRequest),
      concatMap(({ id, payload }) =>
        this.suppliesService.updateSupplyRequest(id, payload).pipe(
          map((supplyRequest) => SuppliesActions.updateSupplyRequestSuccess({ supplyRequest })),
          catchError((error) =>
            of(
              SuppliesActions.updateSupplyRequestFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to update supply request.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  refreshReportAfterSupplyUpdate$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SuppliesActions.updateSupplyRequestSuccess),
      map(({ supplyRequest }) => supplyRequest.reportId),
      filter((reportId): reportId is string => !!reportId),
      map((id) => ReportsActions.loadReport({ id })),
    ),
  );
}
