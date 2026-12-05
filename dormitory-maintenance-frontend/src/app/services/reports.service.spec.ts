import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, Observable } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReportsService } from './reports.service';
import { Report } from '@models/report/report.model';

function rawReport(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'r1',
    studentId: 's1',
    student: { id: 's1', name: 'Student One' },
    category: 'plumbing',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    location: 'A-101',
    severity: 'High',
    status: 'Waiting',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    attachments: [],
    jobs: [],
    events: [],
    ...overrides,
  };
}

interface MutationCase {
  name: string;
  call: (service: ReportsService) => Observable<Report>;
  method: string;
  url: string;
  body?: unknown;
  response?: unknown;
}

describe('ReportsService', () => {
  let service: ReportsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReportsService);
    http = TestBed.inject(HttpTestingController);
  });

  it('loads the role-scoped report list with query parameters', async () => {
    const resultPromise = firstValueFrom(
      service.getReports({
        status: 'Repair in progress',
        category: 'plumbing',
        assignedToMe: true,
        page: 2,
        pageSize: 10,
        sortBy: 'severity',
        sortDir: 'asc',
      }),
    );
    const request = http.expectOne(
      (req) =>
        req.url === '/api/v1/reports' &&
        req.method === 'GET' &&
        req.params.get('status') === 'Repair_in_progress' &&
        req.params.get('category') === 'plumbing' &&
        req.params.get('assignedToMe') === 'true' &&
        req.params.get('page') === '2' &&
        req.params.get('pageSize') === '10' &&
        req.params.get('sortBy') === 'severity' &&
        req.params.get('sortDir') === 'asc',
    );

    request.flush({ items: [rawReport()], total: 42, page: 2, pageSize: 10 });

    const page = await resultPromise;
    expect(page.items.map((report) => report.id)).toEqual(['r1']);
    expect(page.total).toBe(42);
    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(10);
  });

  it('loads one report through the shared mapper', async () => {
    const resultPromise = firstValueFrom(service.getReport('r1'));
    http.expectOne('/api/v1/reports/r1').flush(
      rawReport({ status: 'Repair_in_progress' }),
    );

    expect((await resultPromise).status).toBe('Repair in progress');
  });

  it('creates a report with backend attachment DTO fields', async () => {
    const resultPromise = firstValueFrom(
      service.createReport({
        title: 'Leaking tap',
        description: 'The tap will not stop dripping.',
        category: 'plumbing',
        location: 'A-101',
        severity: 'High',
        photoUrl: 'https://example.test/photo.jpg',
      }),
    );
    const request = http.expectOne('/api/v1/reports');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      title: 'Leaking tap',
      category: 'plumbing',
      severity: 'High',
      attachments: ['https://example.test/photo.jpg'],
    });
    request.flush(rawReport());

    expect((await resultPromise).id).toBe('r1');
  });

  const mutations: MutationCase[] = [
    {
      name: 'updates a report',
      call: (service) => service.updateReport('r1', { title: 'Updated' }),
      method: 'PATCH',
      url: '/api/v1/reports/r1',
      body: { title: 'Updated' },
      response: {},
    },
    {
      name: 'cancels a report',
      call: (service) => service.cancelReport('r1'),
      method: 'POST',
      url: '/api/v1/reports/r1/cancel',
      response: {},
    },
    {
      name: 'accepts a report',
      call: (service) => service.acceptReport('r1'),
      method: 'POST',
      url: '/api/v1/reports/r1/accept',
      response: { id: 'j1', reportId: 'r1' },
    },
    {
      name: 'updates severity',
      call: (service) => service.updateSeverity('r1', 'Critical', 'Escalated'),
      method: 'PATCH',
      url: '/api/v1/reports/r1',
      body: { severity: 'Critical', comment: 'Escalated' },
      response: {},
    },
    {
      name: 'updates report status with the API enum name',
      call: (service) => service.updateReportStatus('r1', 'Repair in progress', 'Started'),
      method: 'PATCH',
      url: '/api/v1/reports/r1',
      body: { status: 'Repair_in_progress', comment: 'Started' },
      response: {},
    },
    {
      name: 'reassigns a report with newJanitorId',
      call: (service) => service.reassignReport('r1', 'jan-2', 'Reassigned'),
      method: 'POST',
      url: '/api/v1/reports/r1/reassign',
      body: { newJanitorId: 'jan-2', comment: 'Reassigned' },
      response: {},
    },
    {
      name: 'sets a time estimate through the job endpoint',
      call: (service) => service.setTimeEstimate('r1', 'j1', 45, 'Needs more time'),
      method: 'PATCH',
      url: '/api/v1/jobs/j1',
      body: { estimateMinutes: 45, comment: 'Needs more time' },
      response: { id: 'j1', reportId: 'r1' },
    },
    {
      name: 'updates job status through the job endpoint',
      call: (service) => service.updateJobStatus('r1', 'j1', 'Finished', 'Done'),
      method: 'PATCH',
      url: '/api/v1/jobs/j1',
      body: { status: 'Finished', comment: 'Done' },
      response: { id: 'j1', reportId: 'r1' },
    },
    {
      name: 'resumes a job through the job endpoint',
      call: (service) => service.resumeJob('r1', 'j1'),
      method: 'PATCH',
      url: '/api/v1/jobs/j1',
      body: { status: 'Repair_in_progress' },
      response: { id: 'j1', reportId: 'r1' },
    },
  ];

  it.each(mutations)('$name and refreshes the canonical report', async (mutation) => {
    const resultPromise = firstValueFrom(mutation.call(service));
    const request = http.expectOne(mutation.url);
    expect(request.request.method).toBe(mutation.method);
    if (mutation.body) {
      expect(request.request.body).toMatchObject(mutation.body);
    }
    request.flush(mutation.response ?? {});

    const refresh = http.expectOne('/api/v1/reports/r1');
    expect(refresh.request.method).toBe('GET');
    refresh.flush(
      rawReport({ status: 'Repair_in_progress', jobs: [{ id: 'j1', janitorId: 'jan-1', startedAt: '2026-01-01T00:00:00.000Z' }] }),
    );

    const report = await resultPromise;
    expect(report.id).toBe('r1');
    expect(report.status).toBe('Repair in progress');
  });
});
