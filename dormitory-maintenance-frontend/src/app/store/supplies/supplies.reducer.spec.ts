import { SupplyRequest } from '@models/supply.model';
import { SuppliesActions } from './supplies.actions';
import { suppliesReducer } from './supplies.reducer';
import { initialSuppliesState, SuppliesState } from './supplies.state';

function supply(overrides: Partial<SupplyRequest> = {}): SupplyRequest {
  return {
    id: 'sr1',
    reportId: 'r1',
    jobId: 'j1',
    janitorId: 'jan-1',
    janitorName: 'Janitor One',
    items: [{ id: 'i1', item: 'Copper pipe', quantity: 2 }],
    justification: 'Broken joint',
    status: 'Requested',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function stateWith(requests: SupplyRequest[], overrides: Partial<SuppliesState> = {}): SuppliesState {
  return {
    ...initialSuppliesState,
    entities: Object.fromEntries(requests.map((request) => [request.id, request])),
    ids: requests.map((request) => request.id),
    ...overrides,
  };
}

describe('suppliesReducer', () => {
  it('replaces the supply list on load success', () => {
    const previous = stateWith([supply({ id: 'old' })], { listStatus: 'loading' });

    const state = suppliesReducer(
      previous,
      SuppliesActions.loadSupplyRequestsSuccess({ requests: [supply()] }),
    );

    expect(state.ids).toEqual(['sr1']);
    expect(state.entities['old']).toBeUndefined();
    expect(state.listStatus).toBe('loaded');
  });

  it('tracks a request per report and upserts the created request', () => {
    const started = suppliesReducer(
      initialSuppliesState,
      SuppliesActions.requestSupplies({
        reportId: 'r1',
        items: [{ item: 'Copper pipe', quantity: 2 }],
      }),
    );
    expect(started.requestingReportIds).toEqual(['r1']);

    const state = suppliesReducer(
      started,
      SuppliesActions.requestSuppliesSuccess({ supplyRequest: supply() }),
    );

    expect(state.requestingReportIds).toEqual([]);
    expect(state.entities['sr1']).toEqual(supply());
  });

  it('tracks updates and failures without dropping entities', () => {
    const previous = stateWith([supply()]);
    const started = suppliesReducer(
      previous,
      SuppliesActions.updateSupplyRequest({
        id: 'sr1',
        payload: { status: 'Ordered' },
      }),
    );
    expect(started.savingIds).toEqual(['sr1']);

    const succeeded = suppliesReducer(
      started,
      SuppliesActions.updateSupplyRequestSuccess({
        supplyRequest: supply({ status: 'Ordered' }),
      }),
    );
    expect(succeeded.savingIds).toEqual([]);
    expect(succeeded.entities['sr1'].status).toBe('Ordered');

    const failed = suppliesReducer(
      { ...started, savingIds: ['sr1'] },
      SuppliesActions.updateSupplyRequestFailure({ id: 'sr1', error: 'Denied' }),
    );
    expect(failed.savingIds).toEqual([]);
    expect(failed.mutationError).toBe('Denied');
    expect(failed.entities['sr1']).toEqual(supply());
  });

  it('stores load errors and keeps requests', () => {
    const state = suppliesReducer(
      stateWith([supply()]),
      SuppliesActions.loadSupplyRequestsFailure({ error: 'Offline' }),
    );

    expect(state.listStatus).toBe('error');
    expect(state.listError).toBe('Offline');
    expect(state.entities['sr1']).toBeDefined();
  });

  it('resets on session boundary', () => {
    const previous = stateWith([supply()], {
      listStatus: 'loaded',
      mutationError: 'x',
      savingIds: ['sr1'],
    });

    expect(suppliesReducer(previous, SuppliesActions.resetSupplies())).toEqual(
      initialSuppliesState,
    );
  });
});
