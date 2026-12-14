import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideStore } from '@ngrx/store';
import { Store } from '@ngrx/store';
import { Subject } from 'rxjs';
import { User } from '@models/user/user.model';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { UserTable } from './user-table';

describe('UserTable', () => {
  let component: UserTable;
  let fixture: ComponentFixture<UserTable>;
  let actions$: Subject<any>;
  let store: Store;

  const user: User = {
    id: 'u1',
    email: 'student@dorm.edu',
    name: 'Student',
    role: 'student',
    isActive: false,
    activatedAt: null,
    createdAt: '2026-11-29T00:00:00Z',
  };

  beforeEach(async () => {
    actions$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [UserTable],
      providers: [provideStore(), provideMockActions(() => actions$)],
    }).compileComponents();

    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(UserTable);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('users', [user]);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not allow enabling a user who never activated the account', () => {
    expect(component.canEnable(user)).toBe(false);
    expect(component.canEnable({ ...user, activatedAt: '2026-11-29T01:00:00Z' })).toBe(true);
  });

  it('dispatches a resend action for an unactivated user', () => {
    const dispatch = vi.spyOn(store, 'dispatch');
    component.resendActivation(user);
    expect(dispatch).toHaveBeenCalledWith(
      AdminUsersActions.resendActivationEmail({ id: user.id }),
    );
  });

  it('shows delivery feedback from a successful resend', async () => {
    actions$.next(
      AdminUsersActions.resendActivationEmailSuccess({
        message: 'Activation email sent',
        emailSent: false,
      }),
    );
    await fixture.whenStable();
    expect((component as any).notice()).toContain('SMTP');
  });
});
