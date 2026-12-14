import { SupplyRequest } from '@models/supply.model';
import {
  selectAllSupplyRequests,
  selectSupplyEntities,
  selectSupplyIds,
  selectSupplyRequestsByReport,
  selectSupplyRequestsByStatus,
} from './supplies.selectors';
import { SuppliesState } from './supplies.state';

function supply(overrides: Partial<SupplyRequest> = {}): SupplyRequest {
  return {
    id: 'sr1',
    reportId: 'r1',
    jobId: 'j1',
    janitorId: 'jan-1',
    items: [{ id: 'i1', item: 'Copper pipe', quantity: 2 }],
    status: 'Requested',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function requestsFrom(requestList: SupplyRequest[]): SupplyRequest[] {
  const state: SuppliesState = {
    entities: Object.fromEntries(requestList.map((request) => [request.id, request])),
    ids: requestList.map((request) => request.id),
    listStatus: 'loaded',
    listError: null,
    requestingReportIds: [],
    savingIds: [],
    mutationError: null,
  };
  return selectAllSupplyRequests.projector(
    selectSupplyEntities.projector(state),
    selectSupplyIds.projector(state),
  );
}

describe('supplies selectors', () => {
  it('projects requests by report and status', () => {
    const requests = requestsFrom([
      supply({ id: 'sr1', reportId: 'r1', status: 'Requested' }),
      supply({ id: 'sr2', reportId: 'r1', status: 'Ordered' }),
      supply({ id: 'sr3', reportId: 'r2', status: 'Requested' }),
    ]);

    expect(selectSupplyRequestsByReport('r1').projector(requests).map((item) => item.id)).toEqual([
      'sr1',
      'sr2',
    ]);
    expect(selectSupplyRequestsByStatus('Requested').projector(requests).map((item) => item.id)).toEqual([
      'sr1',
      'sr3',
    ]);
  });
});
