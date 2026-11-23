import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, map, switchMap } from 'rxjs/operators';
import { JanitorService } from '@services/janitor.service';
import { JanitorActions } from '@store/actions/janitor.actions';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

@Injectable()
export class JanitorEffects {
  private readonly actions$ = inject(Actions);
  private readonly janitorService = inject(JanitorService);

  loadOpenReports$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.loadOpenReports),
      exhaustMap(() =>
        this.janitorService.getOpenReports().pipe(
          map((reports) => JanitorActions.loadOpenReportsSuccess({ reports })),
          catchError((error) =>
            of(
              JanitorActions.loadOpenReportsFailure({
                error: getHttpErrorMessage(error, 'Failed to load open reports'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loadMyJobs$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.loadMyJobs),
      exhaustMap(() =>
        this.janitorService.getMyJobs().pipe(
          map((jobs) => JanitorActions.loadMyJobsSuccess({ jobs })),
          catchError((error) =>
            of(
              JanitorActions.loadMyJobsFailure({
                error: getHttpErrorMessage(error, 'Failed to load jobs'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loadJobDetail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.loadJobDetail),
      switchMap(({ id }) =>
        this.janitorService.getReportById(id).pipe(
          map((report) => JanitorActions.loadJobDetailSuccess({ report })),
          catchError((error) =>
            of(
              JanitorActions.loadJobDetailFailure({
                error: getHttpErrorMessage(error, 'Failed to load job details'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  acceptReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.acceptReport),
      exhaustMap(({ id }) =>
        this.janitorService.acceptReport(id).pipe(
          map((report) => JanitorActions.acceptReportSuccess({ report })),
          catchError((error) =>
            of(
              JanitorActions.acceptReportFailure({
                error: getHttpErrorMessage(error, 'Failed to accept report'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  setTimeEstimate$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.setTimeEstimate),
      concatMap(({ id, minutes, justification }) =>
        this.janitorService.setTimeEstimate(id, minutes, justification).pipe(
          map((report) => JanitorActions.setTimeEstimateSuccess({ report })),
          catchError((error) =>
            of(
              JanitorActions.setTimeEstimateFailure({
                error: getHttpErrorMessage(error, 'Failed to set time estimate'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  updateStatus$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.updateStatus),
      concatMap(({ id, status, comment }) =>
        this.janitorService.updateStatus(id, status, comment).pipe(
          map((report) => JanitorActions.updateStatusSuccess({ report })),
          catchError((error) =>
            of(
              JanitorActions.updateStatusFailure({
                error: getHttpErrorMessage(error, 'Failed to update status'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  requestSupplies$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.requestSupplies),
      concatMap(({ payload }) =>
        this.janitorService.requestSupplies(payload).pipe(
          switchMap((supplyRequest) =>
            this.janitorService.getReportById(payload.reportId).pipe(
              map((report) => JanitorActions.requestSuppliesSuccess({ supplyRequest, report })),
            ),
          ),
          catchError((error) =>
            of(
              JanitorActions.requestSuppliesFailure({
                error: getHttpErrorMessage(error, 'Failed to request supplies'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  resumeJob$ = createEffect(() =>
    this.actions$.pipe(
      ofType(JanitorActions.resumeJob),
      concatMap(({ id }) =>
        this.janitorService.resumeJob(id).pipe(
          map((report) => JanitorActions.resumeJobSuccess({ report })),
          catchError((error) =>
            of(
              JanitorActions.resumeJobFailure({
                error: getHttpErrorMessage(error, 'Failed to resume job'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
