import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdjustSeverityFormComponent } from './adjust-severity-form.component';

describe('AdjustSeverityFormComponent', () => {
  let component: AdjustSeverityFormComponent;
  let fixture: ComponentFixture<AdjustSeverityFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdjustSeverityFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdjustSeverityFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
