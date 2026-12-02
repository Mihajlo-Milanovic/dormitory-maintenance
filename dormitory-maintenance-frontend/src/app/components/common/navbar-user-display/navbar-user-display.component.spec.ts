import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavbarUserDisplayComponent } from './navbar-user-display.component';

describe('NavbarUserDisplayComponent', () => {
  let component: NavbarUserDisplayComponent;
  let fixture: ComponentFixture<NavbarUserDisplayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarUserDisplayComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarUserDisplayComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
