import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorContainerComponent } from './error-container.component';

describe('Error', () => {
  let component: ErrorContainerComponent;
  let fixture: ComponentFixture<ErrorContainerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ErrorContainerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ErrorContainerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
