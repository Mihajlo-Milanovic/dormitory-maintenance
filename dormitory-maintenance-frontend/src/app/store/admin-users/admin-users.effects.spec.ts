import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AdminUsersEffects } from './admin-users.effects';
import { AdminUsersActions } from './admin-users.actions';
import { AdminService } from '@services/admin.service';
import { User } from '@models/user/user.model';
import { CsvImportResult } from '@models/csv-import-result.model';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

describe('AdminUsersEffects', () => {
  let actions$: Subject<any>;
  let effects: AdminUsersEffects;
  let adminService: any;
  const user = {
    id: 'u1',
    email: 'a@b.com',
    name: 'A',
    role: 'student',
    isActive: true,
    createdAt: 'x',
  } as User;
  const importResult: CsvImportResult = { imported: 2, errors: [] };

  beforeEach(() => {
    actions$ = new Subject();
    adminService = {
      getUsers: vi.fn(),
      createUser: vi.fn(),
      createUserWithInvite: vi.fn(),
      importUsersCsv: vi.fn(),
      updateUser: vi.fn(),
      resendActivationEmail: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        AdminUsersEffects,
        provideMockActions(() => actions$ as Observable<any>),
        { provide: AdminService, useValue: adminService },
      ],
    });
    effects = TestBed.inject(AdminUsersEffects);
  });

  it('loads users', () => {
    adminService.getUsers.mockReturnValue(of([user]));
    const results: any[] = [];
    effects.loadUsers$.subscribe((a) => results.push(a));
    actions$.next(AdminUsersActions.loadUsers());
    expect(results).toEqual([AdminUsersActions.loadUsersSuccess({ users: [user] })]);
  });

  it('creates user and forwards activation email status', () => {
    adminService.createUserWithInvite.mockReturnValue(of({ user, emailSent: true }));
    const results: any[] = [];
    effects.createUser$.subscribe((a) => results.push(a));
    actions$.next(AdminUsersActions.createUser({ payload: { name: 'A' } }));
    expect(results[0]).toEqual(
      AdminUsersActions.createUserSuccess({ user, emailSent: true }),
    );
  });

  it('resends an activation email', () => {
    adminService.resendActivationEmail.mockReturnValue(
      of({ message: 'Activation email sent', emailSent: true, user: { id: 'u1', email: 'a@b.com' } }),
    );
    const results: any[] = [];
    effects.resendActivationEmail$.subscribe((a) => results.push(a));
    actions$.next(AdminUsersActions.resendActivationEmail({ id: 'u1' }));
    expect(results[0]).toEqual(
      AdminUsersActions.resendActivationEmailSuccess({
        message: 'Activation email sent',
        emailSent: true,
      }),
    );
  });

  it('imports csv and triggers reload', () => {
    adminService.importUsersCsv.mockReturnValue(of(importResult));
    const importResults: any[] = [];
    const reloadResults: any[] = [];
    effects.importUsersCsv$.subscribe((a) => importResults.push(a));
    effects.reloadAfterImport$.subscribe((a) => reloadResults.push(a));
    actions$.next(AdminUsersActions.importUsersCsv({ csv: 'a,b' }));
    expect(importResults).toEqual([
      AdminUsersActions.importUsersCsvSuccess({ result: importResult }),
    ]);
    actions$.next(AdminUsersActions.importUsersCsvSuccess({ result: importResult }));
    expect(reloadResults).toEqual([AdminUsersActions.loadUsers()]);
  });

  it('forwards import failures with the HTTP error message', () => {
    const error = { error: { message: 'Bad CSV' } };
    adminService.importUsersCsv.mockReturnValue(throwError(() => error));
    const results: any[] = [];
    effects.importUsersCsv$.subscribe((a) => results.push(a));
    actions$.next(AdminUsersActions.importUsersCsv({ csv: 'a,b' }));
    expect(results).toEqual([
      AdminUsersActions.importUsersCsvFailure({
        error: getHttpErrorMessage(error, 'Failed to import CSV.'),
      }),
    ]);
  });

  it('updates user and reports errors', () => {
    adminService.updateUser.mockReturnValue(of({ ...user, isActive: false }));
    const results: any[] = [];
    effects.updateUser$.subscribe((a) => results.push(a));
    actions$.next(AdminUsersActions.updateUser({ id: 'u1', payload: { isActive: false } }));
    expect(results[0].type).toBe(AdminUsersActions.updateUserSuccess.type);

    adminService.updateUser.mockReturnValue(throwError(() => new Error('bad')));
    actions$.next(AdminUsersActions.updateUser({ id: 'u1', payload: { isActive: false } }));
    expect(results[1].type).toBe(AdminUsersActions.updateUserFailure.type);
  });
});
