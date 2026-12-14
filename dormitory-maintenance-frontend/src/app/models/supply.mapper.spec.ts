import { describe, expect, it } from 'vitest';
import { mapApiSupply, mapApiSupplyList, mapSupplyStatus, toApiSupplyStatus } from './supply.mapper';

function rawSupply(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'sr1',
    jobId: 'j1',
    janitorId: 'jan-1',
    items: [{ id: 'i1', item: 'Copper pipe', quantity: 2 }],
    justification: 'Broken joint',
    status: 'requested',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    job: { id: 'j1', report: { id: 'r1' } },
    janitor: { id: 'jan-1', name: 'Janitor One' },
    ...overrides,
  };
}

describe('supply mapper', () => {
  it('maps API status values to title case and back', () => {
    expect(mapSupplyStatus('requested')).toBe('Requested');
    expect(mapSupplyStatus('ordered')).toBe('Ordered');
    expect(mapSupplyStatus('delivered')).toBe('Delivered');
    expect(mapSupplyStatus('unknown')).toBeUndefined();
    expect(toApiSupplyStatus('Requested')).toBe('requested');
    expect(toApiSupplyStatus('Delivered')).toBe('delivered');
  });

  it('derives the report id from the nested job when it is absent at the top level', () => {
    const supply = mapApiSupply(rawSupply());

    expect(supply).toMatchObject({
      id: 'sr1',
      reportId: 'r1',
      jobId: 'j1',
      janitorId: 'jan-1',
      janitorName: 'Janitor One',
      justification: 'Broken joint',
      status: 'Requested',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    expect(supply.items).toEqual([
      { id: 'i1', item: 'Copper pipe', quantity: 2, unit: undefined },
    ]);
  });

  it('uses a top-level report id and arrival time when present', () => {
    const supply = mapApiSupply(
      rawSupply({
        reportId: 'r9',
        arrivalAt: '2026-02-01T12:00:00.000Z',
        status: 'delivered',
      }),
    );

    expect(supply.reportId).toBe('r9');
    expect(supply.status).toBe('Delivered');
    expect(supply.arrivalAt).toBe('2026-02-01T12:00:00.000Z');
  });

  it('rejects payloads without an id', () => {
    expect(() => mapApiSupply(null)).toThrow('Invalid supply request payload');
    expect(() => mapApiSupply({ ...rawSupply(), id: '' })).toThrow(
      'Supply request payload is missing an id',
    );
  });

  it('maps supply lists', () => {
    expect(mapApiSupplyList([rawSupply()])).toHaveLength(1);
    expect(mapApiSupplyList(null)).toEqual([]);
  });

  it('falls back to legacy single-item payloads', () => {
    const supply = mapApiSupply({
      ...rawSupply(),
      items: undefined,
      item: 'Old valve',
      quantity: 3,
    });

    expect(supply.items).toEqual([
      { id: 'sr1-item-0', item: 'Old valve', quantity: 3 },
    ]);
  });
});
