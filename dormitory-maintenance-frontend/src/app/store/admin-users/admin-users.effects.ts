import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, concatMap, exhaustMap, map } from 'rxjs/operators';
import { AdminService } from '@services/admin.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';
import { AdminUsersActions } from './admin-users.actions';

@Injectable()
export class AdminUsersEffects {
  private readonly actions$ = inject(Actions);
  private readonly adminService = inject(AdminService);

  loadUsers$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.loadUsers),
      exhaustMap(() =>
        this.adminService.getUsers().pipe(
          map((users) => AdminUsersActions.loadUsersSuccess({ users })),
          catchError((error) =>
            of(
              AdminUsersActions.loadUsersFailure({
                error: getHttpErrorMessage(error, 'Failed to load users.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  createUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.createUser),
      concatMap(({ payload }) =>
        this.adminService.createUserWithInvite(payload).pipe(
          map(({ user, emailSent }) =>
            AdminUsersActions.createUserSuccess({ user, emailSent }),
          ),
          catchError((error) =>
            of(
              AdminUsersActions.createUserFailure({
                error: getHttpErrorMessage(error, 'Failed to create user.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  importUsersCsv$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.importUsersCsv),
      concatMap(({ csv }) =>
        this.adminService.importUsersCsv(csv).pipe(
          map((result) => AdminUsersActions.importUsersCsvSuccess({ result })),
          catchError((error) =>
            of(
              AdminUsersActions.importUsersCsvFailure({
                error: getHttpErrorMessage(error, 'Failed to import CSV.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  reloadAfterImport$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.importUsersCsvSuccess),
      map(() => AdminUsersActions.loadUsers()),
    ),
  );

  updateUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.updateUser),
      concatMap(({ id, payload }) =>
        this.adminService.updateUser(id, payload).pipe(
          map((user) => AdminUsersActions.updateUserSuccess({ user })),
          catchError((error) =>
            of(
              AdminUsersActions.updateUserFailure({
                error: getHttpErrorMessage(error, 'Failed to update user status.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  resendActivationEmail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AdminUsersActions.resendActivationEmail),
      concatMap(({ id }) =>
        this.adminService.resendActivationEmail(id).pipe(
          map(({ message, emailSent }) =>
            AdminUsersActions.resendActivationEmailSuccess({ message, emailSent }),
          ),
          catchError((error) =>
            of(
              AdminUsersActions.resendActivationEmailFailure({
                error: getHttpErrorMessage(error, 'Failed to resend activation email.'),
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
