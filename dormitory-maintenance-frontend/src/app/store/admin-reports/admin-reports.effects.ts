import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, map } from 'rxjs/operators';
import { AdminService } from '@services/admin.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { AdminReportsActions } from './admin-reports.actions';

@Injectable()
export class AdminReportsEffects {
  private readonly actions$ = inject(Actions);
  private readonly adminService = inject(AdminService);

  loadReports$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminReportsActions.loadReports),
      exhaustMap(() =>
        this.adminService.getAllReports().pipe(
          map((reports) => AdminReportsActions.loadReportsSuccess({ reports })),
          catchError((error) =>
            of(
              AdminReportsActions.loadReportsFailure({
                error: getHttpErrorMessage(error, 'Failed to load reports.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  updateSeverity$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminReportsActions.updateSeverity),
      concatMap(({ reportId, severity, comment }) =>
        this.adminService.updateSeverity(reportId, severity, comment).pipe(
          map((report) => AdminReportsActions.updateSeveritySuccess({ report })),
          catchError((error) =>
            of(
              AdminReportsActions.updateSeverityFailure({
                reportId,
                error: getHttpErrorMessage(error, 'Failed to update severity.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  reassignReport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminReportsActions.reassignReport),
      concatMap(({ reportId, janitorId }) =>
        this.adminService.reassignReport(reportId, janitorId).pipe(
          map((report) => AdminReportsActions.reassignReportSuccess({ report })),
          catchError((error) =>
            of(
              AdminReportsActions.reassignReportFailure({
                reportId,
                error: getHttpErrorMessage(error, 'Failed to reassign job.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
