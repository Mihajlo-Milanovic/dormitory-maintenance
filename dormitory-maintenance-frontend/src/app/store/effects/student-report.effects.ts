import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, map, switchMap, tap } from 'rxjs/operators';
import { StudentReportService } from '@services/student-report.service';
import { StudentReportActions } from '@store/actions/student-report.actions';
import { Router } from '@angular/router';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

@Injectable()
export class StudentReportEffects {
  private readonly actions$ = inject(Actions);
  private readonly studentReportService = inject(StudentReportService);
  private readonly router = inject(Router);

  loadReports$ = createEffect(() =>
    this.actions$.pipe(
      ofType(StudentReportActions.loadReports),
      exhaustMap(() =>
        this.studentReportService.getMyReports().pipe(
          map((reports) => StudentReportActions.loadReportsSuccess({ reports })),
          catchError((error) =>
            of(
              StudentReportActions.loadReportsFailure({
                error: getHttpErrorMessage(error, 'Failed to load reports'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loadReportDetail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(StudentReportActions.loadReportDetail),
      switchMap(({ id }) =>
        this.studentReportService.getReportById(id).pipe(
          map((report) => StudentReportActions.loadReportDetailSuccess({ report })),
          catchError((error) =>
            of(
              StudentReportActions.loadReportDetailFailure({
                error: getHttpErrorMessage(error, 'Failed to load report details'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  createReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(StudentReportActions.createReport),
      concatMap(({ payload }) =>
        this.studentReportService.createReport(payload).pipe(
          map((report) => StudentReportActions.createReportSuccess({ report })),
          catchError((error) =>
            of(
              StudentReportActions.createReportFailure({
                error: getHttpErrorMessage(error, 'Failed to create report'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  createReportSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(StudentReportActions.createReportSuccess),
        tap(() => {
          this.router.navigate(['/student']);
        }),
      ),
    { dispatch: false },
  );

  cancelReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(StudentReportActions.cancelReport),
      concatMap(({ id }) =>
        this.studentReportService.cancelReport(id).pipe(
          map((report) => StudentReportActions.cancelReportSuccess({ report })),
          catchError((error) =>
            of(
              StudentReportActions.cancelReportFailure({
                error: getHttpErrorMessage(error, 'Failed to cancel report'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
