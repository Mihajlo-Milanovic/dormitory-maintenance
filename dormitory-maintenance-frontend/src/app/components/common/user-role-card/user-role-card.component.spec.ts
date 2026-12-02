import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserRoleCardComponent } from './user-role-card.component';

describe('UserRoleCardComponent', () => {
  let component: UserRoleCardComponent;
  let fixture: ComponentFixture<UserRoleCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserRoleCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(UserRoleCardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
