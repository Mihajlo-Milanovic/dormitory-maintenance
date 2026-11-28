import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Store } from '@ngrx/store';
import { provideMockStore } from '@ngrx/store/testing';
import { Subject } from 'rxjs';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { UserCreationForm } from './user-creation-form';

describe('UserCreationForm', () => {
  let component: UserCreationForm;
  let fixture: ComponentFixture<UserCreationForm>;
  let actions$: Subject<unknown>;

  beforeEach(async () => {
    actions$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [UserCreationForm],
      providers: [provideMockStore(), provideMockActions(() => actions$)],
    }).compileComponents();

    fixture = TestBed.createComponent(UserCreationForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exposes every backend specialization to the template', () => {
    expect((component as any).JanitorSpecializations).toEqual([
      'plumbing',
      'electrical',
      'furniture',
      'heating',
      'other',
    ]);
  });

  it('sends all selected specializations when creating a janitor', () => {
    const dispatch = vi.spyOn(TestBed.inject(Store), 'dispatch');
    (component as any).newName = 'Multi Skill';
    (component as any).newEmail = 'multi@dorm.edu';
    (component as any).newSpecializations = ['plumbing', 'electrical'];

    component.createUser();

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      AdminUsersActions.createUser({
        payload: {
          name: 'Multi Skill',
          email: 'multi@dorm.edu',
          role: 'janitor',
          specializations: ['plumbing', 'electrical'],
        },
      }),
    );
  });
});
