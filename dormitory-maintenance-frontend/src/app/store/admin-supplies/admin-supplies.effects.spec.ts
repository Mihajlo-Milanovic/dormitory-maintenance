import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AdminSuppliesEffects } from './admin-supplies.effects';
import { AdminSuppliesActions } from './admin-supplies.actions';
import { AdminService } from '@services/admin.service';
import { SupplyRequest } from '@models/supply.model';

describe('AdminSuppliesEffects', () => {
  let actions$: Subject<any>;
  let effects: AdminSuppliesEffects;
  let adminService: { getSupplyRequests: ReturnType<typeof vi.fn>; updateSupplyRequest: ReturnType<typeof vi.fn> };

  const req: SupplyRequest = {
    id: 's1',
    reportId: 'r1',
    janitorId: 'j1',
    item: 'Pipe',
    quantity: 1,
    justification: 'Broken',
    status: 'Requested',
    createdAt: '2026-11-23T00:00:00Z',
  };

  beforeEach(() => {
    actions$ = new Subject();
    adminService = { getSupplyRequests: vi.fn(), updateSupplyRequest: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        AdminSuppliesEffects,
        provideMockActions(() => actions$ as Observable<any>),
        { provide: AdminService, useValue: adminService },
      ],
    });
    effects = TestBed.inject(AdminSuppliesEffects);
  });

  it('loads supply requests', () => {
    adminService.getSupplyRequests.mockReturnValue(of([req]));
    const results: any[] = [];
    effects.loadSupplyRequests$.subscribe((a) => results.push(a));
    actions$.next(AdminSuppliesActions.loadSupplyRequests());
    expect(results).toEqual([AdminSuppliesActions.loadSupplyRequestsSuccess({ requests: [req] })]);
  });

  it('emits failure on load error', () => {
    adminService.getSupplyRequests.mockReturnValue(throwError(() => new Error('x')));
    const results: any[] = [];
    effects.loadSupplyRequests$.subscribe((a) => results.push(a));
    actions$.next(AdminSuppliesActions.loadSupplyRequests());
    expect(results[0].type).toBe(AdminSuppliesActions.loadSupplyRequestsFailure.type);
  });

  it('updates supply request', () => {
    adminService.updateSupplyRequest.mockReturnValue(of({ ...req, status: 'Ordered' }));
    const results: any[] = [];
    effects.updateSupplyRequest$.subscribe((a) => results.push(a));
    actions$.next(AdminSuppliesActions.updateSupplyRequest({ id: 's1', payload: { status: 'Ordered' } }));
    expect(adminService.updateSupplyRequest).toHaveBeenCalledWith('s1', { status: 'Ordered' });
    expect(results[0]).toEqual(
      AdminSuppliesActions.updateSupplyRequestSuccess({ request: { ...req, status: 'Ordered' } }),
    );
  });
});
