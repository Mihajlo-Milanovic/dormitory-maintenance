import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportBriefCardComponent } from '@components/common/report-brief-card.component/report-brief-card.component';

describe('ReportBriefCardComponent', () => {
  let component: ReportBriefCardComponent;
  let fixture: ComponentFixture<ReportBriefCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportBriefCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportBriefCardComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
