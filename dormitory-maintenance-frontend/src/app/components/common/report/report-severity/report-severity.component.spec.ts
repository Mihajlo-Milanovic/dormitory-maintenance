import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportSeverityComponent } from './report-severity.component';

describe('ReportSeverityComponent', () => {
  let component: ReportSeverityComponent;
  let fixture: ComponentFixture<ReportSeverityComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportSeverityComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportSeverityComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
