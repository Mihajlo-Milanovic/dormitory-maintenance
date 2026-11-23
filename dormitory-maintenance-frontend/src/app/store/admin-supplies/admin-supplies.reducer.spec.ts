import { adminSuppliesReducer } from './admin-supplies.reducer';
import { AdminSuppliesActions } from './admin-supplies.actions';
import { initialAdminSuppliesState } from './admin-supplies.state';
import { SupplyRequest } from '@models/supply.model';

describe('adminSuppliesReducer', () => {
  const req = (overrides: Partial<SupplyRequest> = {}): SupplyRequest => ({
    id: 's1',
    reportId: 'r1',
    janitorId: 'j1',
    item: 'Pipe',
    quantity: 1,
    justification: 'Broken',
    status: 'Requested',
    createdAt: '2026-11-23T00:00:00Z',
    ...overrides,
  });

  it('sets loading on load', () => {
    const state = adminSuppliesReducer(initialAdminSuppliesState, AdminSuppliesActions.loadSupplyRequests());
    expect(state.loading).toBe(true);
    expect(state.error).toBeNull();
  });

  it('stores requests on load success', () => {
    const state = adminSuppliesReducer(
      { ...initialAdminSuppliesState, loading: true },
      AdminSuppliesActions.loadSupplyRequestsSuccess({ requests: [req()] }),
    );
    expect(state.loading).toBe(false);
    expect(state.supplyRequests).toEqual([req()]);
  });

  it('stores error on load failure', () => {
    const state = adminSuppliesReducer(
      { ...initialAdminSuppliesState, loading: true },
      AdminSuppliesActions.loadSupplyRequestsFailure({ error: 'boom' }),
    );
    expect(state.loading).toBe(false);
    expect(state.error).toBe('boom');
  });

  it('tracks saving id and replaces on update success', () => {
    const prev = { ...initialAdminSuppliesState, supplyRequests: [req()] };
    const saving = adminSuppliesReducer(
      prev,
      AdminSuppliesActions.updateSupplyRequest({ id: 's1', payload: { status: 'Ordered' } }),
    );
    expect(saving.savingIds).toEqual(['s1']);

    const done = adminSuppliesReducer(
      saving,
      AdminSuppliesActions.updateSupplyRequestSuccess({ request: req({ status: 'Ordered' }) }),
    );
    expect(done.savingIds).toEqual([]);
    expect(done.supplyRequests[0].status).toBe('Ordered');
  });

  it('stores mutation error on update failure', () => {
    const prev = { ...initialAdminSuppliesState, savingIds: ['s1'] };
    const state = adminSuppliesReducer(
      prev,
      AdminSuppliesActions.updateSupplyRequestFailure({ id: 's1', error: 'fail' }),
    );
    expect(state.savingIds).toEqual([]);
    expect(state.mutationError).toBe('fail');
  });
});
