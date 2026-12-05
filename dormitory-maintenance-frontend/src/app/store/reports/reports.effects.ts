import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { of } from 'rxjs';
import { catchError, concatMap, map, switchMap, take, withLatestFrom } from 'rxjs/operators';
import { ReportsService } from '@services/reports.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { ReportsActions } from './reports.actions';
import { selectReportById } from './reports.selectors';

@Injectable()
export class ReportsEffects {
  private readonly actions$ = inject(Actions);
  private readonly reportsService = inject(ReportsService);
  private readonly store = inject(Store);

  loadReports$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.loadReports),
      switchMap(({ query }) =>
        this.reportsService.getReports(query).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([result, user]) =>
            ReportsActions.loadReportsSuccess({
              reports: result.items,
              total: result.total,
              page: result.page,
              pageSize: result.pageSize,
              userId: user?.id,
            }),
          ),
          catchError((error) =>
            of(
              ReportsActions.loadReportsFailure({
                error: getHttpErrorMessage(error, 'Failed to load reports.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loadActiveJob$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.loadActiveJob),
      switchMap(() =>
        this.reportsService
          .getReports({ assignedToMe: true, activeOnly: true, page: 1, pageSize: 1 })
          .pipe(
            withLatestFrom(this.store.select(selectCurrentUser)),
            map(([result, user]) =>
              ReportsActions.loadActiveJobSuccess({
                report: result.items[0] ?? null,
                userId: user?.id,
              }),
            ),
            catchError((error) =>
              of(
                ReportsActions.loadActiveJobFailure({
                  error: getHttpErrorMessage(error, 'Failed to load active job.'),
                }),
              ),
            ),
          ),
      ),
    ),
  );

  loadReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.loadReport),
      switchMap(({ id }) =>
        this.reportsService.getReport(id).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.loadReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.loadReportFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to load report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  createReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.createReport),
      concatMap(({ request }) =>
        this.reportsService.createReport(request).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.createReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.createReportFailure({
                error: getHttpErrorMessage(error, 'Failed to create report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  editReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.editReport),
      concatMap(({ id, changes }) =>
        this.reportsService.updateReport(id, changes).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.editReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.editReportFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to update report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  cancelReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.cancelReport),
      concatMap(({ id }) =>
        this.reportsService.cancelReport(id).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.cancelReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.cancelReportFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to cancel report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  acceptReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.acceptReport),
      concatMap(({ id }) =>
        this.reportsService.acceptReport(id).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.acceptReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.acceptReportFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to accept report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  updateSeverity$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.updateSeverity),
      concatMap(({ id, severity, comment }) =>
        this.reportsService.updateSeverity(id, severity, comment).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.updateSeveritySuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.updateSeverityFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to update severity.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  updateReportStatus$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.updateReportStatus),
      concatMap(({ id, status, comment }) =>
        this.reportsService.updateReportStatus(id, status, comment).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.updateReportStatusSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.updateReportStatusFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to update report status.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  reassignReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.reassignReport),
      concatMap(({ id, janitorId, comment }) =>
        this.reportsService.reassignReport(id, janitorId, comment).pipe(
          withLatestFrom(this.store.select(selectCurrentUser)),
          map(([report, user]) =>
            ReportsActions.reassignReportSuccess({ report, userId: user?.id }),
          ),
          catchError((error) =>
            of(
              ReportsActions.reassignReportFailure({
                id,
                error: getHttpErrorMessage(error, 'Failed to reassign report.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  setTimeEstimate$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.setTimeEstimate),
      concatMap(({ id, minutes, justification }) =>
        this.store.select(selectReportById(id)).pipe(
          take(1),
          switchMap((report) => {
            if (!report?.activeJobId) {
              return of(
                ReportsActions.setTimeEstimateFailure({
                  id,
                  error: 'This report has no active job to estimate.',
                }),
              );
            }

            return this.reportsService
              .setTimeEstimate(id, report.activeJobId, minutes, justification)
              .pipe(
                withLatestFrom(this.store.select(selectCurrentUser)),
                map(([updated, user]) =>
                  ReportsActions.setTimeEstimateSuccess({ report: updated, userId: user?.id }),
                ),
                catchError((error) =>
                  of(
                    ReportsActions.setTimeEstimateFailure({
                      id,
                      error: getHttpErrorMessage(error, 'Failed to set time estimate.'),
                    }),
                  ),
                ),
              );
          }),
        ),
      ),
    ),
  );

  updateJobStatus$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.updateJobStatus),
      concatMap(({ id, status, comment }) =>
        this.store.select(selectReportById(id)).pipe(
          take(1),
          switchMap((report) => {
            if (!report?.activeJobId) {
              return of(
                ReportsActions.updateJobStatusFailure({
                  id,
                  error: 'This report has no active job to update.',
                }),
              );
            }

            return this.reportsService
              .updateJobStatus(id, report.activeJobId, status, comment)
              .pipe(
                withLatestFrom(this.store.select(selectCurrentUser)),
                map(([updated, user]) =>
                  ReportsActions.updateJobStatusSuccess({ report: updated, userId: user?.id }),
                ),
                catchError((error) =>
                  of(
                    ReportsActions.updateJobStatusFailure({
                      id,
                      error: getHttpErrorMessage(error, 'Failed to update job status.'),
                    }),
                  ),
                ),
              );
          }),
        ),
      ),
    ),
  );

  resumeReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ReportsActions.resumeReport),
      concatMap(({ id }) =>
        this.store.select(selectReportById(id)).pipe(
          take(1),
          switchMap((report) => {
            if (!report?.activeJobId) {
              return of(
                ReportsActions.resumeReportFailure({
                  id,
                  error: 'This report has no active job to resume.',
                }),
              );
            }

            return this.reportsService.resumeJob(id, report.activeJobId).pipe(
              withLatestFrom(this.store.select(selectCurrentUser)),
              map(([updated, user]) =>
                ReportsActions.resumeReportSuccess({ report: updated, userId: user?.id }),
              ),
              catchError((error) =>
                of(
                  ReportsActions.resumeReportFailure({
                    id,
                    error: getHttpErrorMessage(error, 'Failed to resume job.'),
                  }),
                ),
              ),
            );
          }),
        ),
      ),
    ),
  );
}
