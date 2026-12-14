import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Report } from '@models/report/report.model';
import { ReportsActions } from '@store/reports/reports.actions';
import { SuppliesActions } from '@store/supplies/supplies.actions';
import { JobDetailComponent } from './job-detail.component';

function report(): Report {
  return {
    id: 'r1',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    category: 'plumbing',
    location: 'A-101',
    severity: 'High',
    status: 'Accepted',
    studentId: 's1',
    studentName: 'Student One',
    activeJobId: 'j1',
    janitorId: 'jan-1',
    janitorName: 'Janitor One',
    jobs: [],
    attachments: [],
    events: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };
}

describe('JobDetailComponent', () => {
  let fixture: ComponentFixture<JobDetailComponent>;
  let component: JobDetailComponent;
  let store: MockStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobDetailComponent],
      providers: [
        provideRouter([]),
        provideMockStore({
          initialState: {
            reports: {
              entities: { r1: report() },
              ids: ['r1'],
              selectedReportId: 'r1',
              activeJobId: null,
              listStatus: 'loaded',
              detailStatus: 'loaded',
              listError: null,
              detailError: null,
              creating: false,
              savingIds: [],
              mutationError: null,
              ownerUserId: 'jan-1',
            },
          },
        }),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: 'r1' })),
            snapshot: { paramMap: convertToParamMap({ id: 'r1' }) },
          },
        },
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    fixture = TestBed.createComponent(JobDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('dispatches the shared estimate action for the report', () => {
    const dispatch = vi.spyOn(store, 'dispatch');
    (component as any).timeEstimateMinutes = 45;
    (component as any).estimateJustification = 'Complex repair';

    component.onSaveEstimate();

    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.setTimeEstimate({
        id: 'r1',
        minutes: 45,
        justification: 'Complex repair',
      }),
    );
  });

  it('dispatches supply requests against the report aggregate', () => {
    const dispatch = vi.spyOn(store, 'dispatch');
    (component as any).supplyItems = [
      { item: 'Copper pipe', quantity: 2 },
      { item: 'Tape', quantity: 1 },
    ];
    (component as any).supplyJustification = 'Broken joint';

    component.onSubmitSupplyRequest();

    expect(dispatch).toHaveBeenCalledWith(
      SuppliesActions.requestSupplies({
        reportId: 'r1',
        items: [
          { item: 'Copper pipe', quantity: 2 },
          { item: 'Tape', quantity: 1 },
        ],
        justification: 'Broken joint',
      }),
    );
  });
});
