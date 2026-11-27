import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorContainer } from './error-container.component';

describe('Error', () => {
  let component: ErrorContainer;
  let fixture: ComponentFixture<ErrorContainer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErrorContainer],
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorContainer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
