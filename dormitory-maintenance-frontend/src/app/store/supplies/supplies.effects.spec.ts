import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Report } from '@models/report/report.model';
import { SupplyRequest } from '@models/supply.model';
import { SuppliesService } from '@services/supplies.service';
import { ReportsActions } from '@store/reports/reports.actions';
import { SuppliesActions } from './supplies.actions';
import { SuppliesEffects } from './supplies.effects';

function report(overrides: Partial<Report> = {}): Report {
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
    ...overrides,
  };
}

function supply(overrides: Partial<SupplyRequest> = {}): SupplyRequest {
  return {
    id: 'sr1',
    reportId: '',
    janitorId: 'jan-1',
    items: [{ id: 'i1', item: 'Copper pipe', quantity: 2 }],
    status: 'Requested',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function reportState(activeReport: Report | null): Record<string, unknown> {
  return {
    entities: activeReport ? { [activeReport.id]: activeReport } : {},
    ids: activeReport ? [activeReport.id] : [],
    selectedReportId: null,
    listStatus: 'init',
    detailStatus: 'init',
    listError: null,
    detailError: null,
    creating: false,
    savingIds: [],
    mutationError: null,
    ownerUserId: 'u1',
  };
}

describe('SuppliesEffects', () => {
  let actions$: Subject<any>;
  let effects: SuppliesEffects;
  let store: MockStore;
  let suppliesService: Record<string, ReturnType<typeof vi.fn>>;

  function setup(activeReport: Report | null): void {
    TestBed.configureTestingModule({
      providers: [
        SuppliesEffects,
        provideMockActions(() => actions$ as Observable<any>),
        provideMockStore({
          initialState: {
            reports: reportState(activeReport),
          },
        }),
        { provide: SuppliesService, useValue: suppliesService },
      ],
    });
    effects = TestBed.inject(SuppliesEffects);
    store = TestBed.inject(MockStore);
  }

  function collect(source: Observable<unknown>): unknown[] {
    const results: unknown[] = [];
    source.subscribe((action) => results.push(action));
    return results;
  }

  beforeEach(() => {
    actions$ = new Subject();
    suppliesService = {
      getSupplyRequests: vi.fn(),
      requestSupplies: vi.fn(),
      updateSupplyRequest: vi.fn(),
    };
    setup(report());
  });

  it('loads supply requests', () => {
    const request = supply({ reportId: 'r1' });
    suppliesService['getSupplyRequests'].mockReturnValue(of([request]));
    const results = collect(effects.loadSupplyRequests$);

    actions$.next(SuppliesActions.loadSupplyRequests());

    expect(results).toEqual([SuppliesActions.loadSupplyRequestsSuccess({ requests: [request] })]);
  });

  it('resolves the active job and preserves the report id for the response', () => {
    suppliesService['requestSupplies'].mockReturnValue(of(supply()));
    const results = collect(effects.requestSupplies$);

    actions$.next(
      SuppliesActions.requestSupplies({
        reportId: 'r1',
        items: [{ item: 'Copper pipe', quantity: 2 }],
        justification: 'Broken joint',
      }),
    );

    expect(suppliesService['requestSupplies']).toHaveBeenCalledWith('j1', {
      items: [{ item: 'Copper pipe', quantity: 2 }],
      justification: 'Broken joint',
    });
    expect(results).toEqual([
      SuppliesActions.requestSuppliesSuccess({
        supplyRequest: supply({ reportId: 'r1', jobId: 'j1' }),
      }),
    ]);
  });

  it('fails a supply request when the report has no active job', () => {
    store.setState({ reports: reportState(null) });
    const results = collect(effects.requestSupplies$);

    actions$.next(
      SuppliesActions.requestSupplies({
        reportId: 'r1',
        items: [{ item: 'Copper pipe', quantity: 2 }],
      }),
    );

    expect(suppliesService['requestSupplies']).not.toHaveBeenCalled();
    expect(results).toEqual([
      SuppliesActions.requestSuppliesFailure({
        reportId: 'r1',
        error: 'This report has no active job for a supply request.',
      }),
    ]);
  });

  it('refreshes the report after a supply request succeeds', () => {
    const results = collect(effects.refreshReportAfterSupplyRequest$);

    actions$.next(
      SuppliesActions.requestSuppliesSuccess({
        supplyRequest: supply({ reportId: 'r1', jobId: 'j1' }),
      }),
    );

    expect(results).toEqual([ReportsActions.loadReport({ id: 'r1' })]);
  });

  it('updates a supply request and refreshes its report', () => {
    const updated = supply({ reportId: 'r1', status: 'Ordered' });
    suppliesService['updateSupplyRequest'].mockReturnValue(of(updated));
    const updateResults = collect(effects.updateSupplyRequest$);
    const refreshResults = collect(effects.refreshReportAfterSupplyUpdate$);

    actions$.next(
      SuppliesActions.updateSupplyRequest({
        id: 'sr1',
        payload: { status: 'Ordered' },
      }),
    );
    actions$.next(SuppliesActions.updateSupplyRequestSuccess({ supplyRequest: updated }));

    expect(suppliesService['updateSupplyRequest']).toHaveBeenCalledWith('sr1', {
      status: 'Ordered',
    });
    expect(updateResults).toEqual([
      SuppliesActions.updateSupplyRequestSuccess({ supplyRequest: updated }),
    ]);
    expect(refreshResults).toEqual([ReportsActions.loadReport({ id: 'r1' })]);
  });

  it('maps failures to readable errors', () => {
    suppliesService['requestSupplies'].mockReturnValue(
      throwError(() => ({ error: { message: 'Conflict' } })),
    );
    const results = collect(effects.requestSupplies$);

    actions$.next(
      SuppliesActions.requestSupplies({
        reportId: 'r1',
        items: [{ item: 'Copper pipe', quantity: 2 }],
      }),
    );

    expect(results).toEqual([
      SuppliesActions.requestSuppliesFailure({
        reportId: 'r1',
        error: 'Conflict',
      }),
    ]);
  });
});
