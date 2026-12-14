import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SuppliesService } from './supplies.service';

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

describe('SuppliesService', () => {
  let service: SuppliesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SuppliesService);
    http = TestBed.inject(HttpTestingController);
  });

  it('loads and maps the supply queue', async () => {
    const resultPromise = firstValueFrom(service.getSupplyRequests());
    http.expectOne('/api/v1/supplies').flush([rawSupply()]);

    const [supply] = await resultPromise;
    expect(supply.reportId).toBe('r1');
    expect(supply.status).toBe('Requested');
  });

  it('creates a supply request through the job endpoint', async () => {
    const resultPromise = firstValueFrom(
      service.requestSupplies('j1', {
        items: [{ item: 'Copper pipe', quantity: 2 }],
        justification: 'Broken joint',
      }),
    );
    const request = http.expectOne('/api/v1/jobs/j1/supply-requests');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      items: [{ item: 'Copper pipe', quantity: 2 }],
      justification: 'Broken joint',
    });
    request.flush(rawSupply({ job: undefined, jobId: 'j1' }));

    const supply = await resultPromise;
    expect(supply.id).toBe('sr1');
    expect(supply.jobId).toBe('j1');
  });

  it('updates a supply request with the lowercase API status', async () => {
    const resultPromise = firstValueFrom(
      service.updateSupplyRequest('sr1', {
        status: 'Ordered',
        arrivalAt: '2026-02-01T12:00:00.000Z',
      }),
    );
    const request = http.expectOne('/api/v1/supplies/sr1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      status: 'ordered',
      arrivalAt: '2026-02-01T12:00:00.000Z',
    });
    request.flush(rawSupply({ status: 'ordered' }));

    const supply = await resultPromise;
    expect(supply.status).toBe('Ordered');
    expect(supply.reportId).toBe('r1');
  });
});
