import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Report } from '@models/report/report.model';
import { ReportsService } from '@services/reports.service';
import { ReportsActions } from './reports.actions';
import { ReportsEffects } from './reports.effects';
import { ReportsState } from './reports.state';

function report(overrides: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    category: 'plumbing',
    location: 'A-101',
    severity: 'High',
    status: 'Waiting',
    studentId: 's1',
    studentName: 'Student One',
    jobs: [],
    attachments: [],
    events: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

function reportsState(reportList: Report[]): ReportsState {
  return {
    entities: Object.fromEntries(reportList.map((item) => [item.id, item])),
    ids: reportList.map((item) => item.id),
    selectedReportId: null,
    activeJobId: null,
    listStatus: 'init',
    detailStatus: 'init',
    listError: null,
    detailError: null,
    listTotal: 0,
    listPage: 1,
    listPageSize: 20,
    listSort: { by: 'createdAt', dir: 'desc' },
    listFilters: {},
    creating: false,
    savingIds: [],
    mutationError: null,
    ownerUserId: 'u1',
  };
}

function user() {
  return {
    id: 'u1',
    email: 'user@example.test',
    name: 'User One',
    role: 'student',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('ReportsEffects', () => {
  let actions$: Subject<any>;
  let effects: ReportsEffects;
  let store: MockStore;
  let reportsService: Record<string, ReturnType<typeof vi.fn>>;

  function collect(source: Observable<unknown>): unknown[] {
    const results: unknown[] = [];
    source.subscribe((action) => results.push(action));
    return results;
  }

  beforeEach(() => {
    actions$ = new Subject();
    reportsService = {
      getReports: vi.fn(),
      getReport: vi.fn(),
      createReport: vi.fn(),
      updateReport: vi.fn(),
      cancelReport: vi.fn(),
      acceptReport: vi.fn(),
      updateSeverity: vi.fn(),
      updateReportStatus: vi.fn(),
      reassignReport: vi.fn(),
      setTimeEstimate: vi.fn(),
      updateJobStatus: vi.fn(),
      resumeJob: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        ReportsEffects,
        provideMockActions(() => actions$ as Observable<any>),
        provideMockStore({
          initialState: {
            auth: { user: user(), isAuthenticated: true, initialized: true },
            reports: reportsState([]),
          },
        }),
        { provide: ReportsService, useValue: reportsService },
      ],
    });
    effects = TestBed.inject(ReportsEffects);
    store = TestBed.inject(MockStore);
  });

  it('loads the report list and tags the result with the current user', () => {
    const loaded = report();
    reportsService['getReports'].mockReturnValue(
      of({ items: [loaded], total: 42, page: 2, pageSize: 10 }),
    );
    const results = collect(effects.loadReports$);

    actions$.next(ReportsActions.loadReports({ query: { status: 'Waiting' } }));

    expect(reportsService['getReports']).toHaveBeenCalledWith({ status: 'Waiting' });
    expect(results).toEqual([
      ReportsActions.loadReportsSuccess({
        reports: [loaded],
        total: 42,
        page: 2,
        pageSize: 10,
        userId: 'u1',
      }),
    ]);
  });

  it('loads the active job independently of the current page', () => {
    const active = report({ status: 'Repair in progress' });
    reportsService['getReports'].mockReturnValue(
      of({ items: [active], total: 1, page: 1, pageSize: 1 }),
    );
    const results = collect(effects.loadActiveJob$);

    actions$.next(ReportsActions.loadActiveJob());

    expect(reportsService['getReports']).toHaveBeenCalledWith({
      assignedToMe: true,
      activeOnly: true,
      page: 1,
      pageSize: 1,
    });
    expect(results).toEqual([
      ReportsActions.loadActiveJobSuccess({ report: active, userId: 'u1' }),
    ]);
  });

  it('maps load failures to readable errors', () => {
    reportsService['getReports'].mockReturnValue(
      throwError(() => ({ error: { message: 'Offline' } })),
    );
    const results = collect(effects.loadReports$);

    actions$.next(ReportsActions.loadReports({}));

    expect(results).toEqual([ReportsActions.loadReportsFailure({ error: 'Offline' })]);
  });

  it('loads one report', () => {
    const loaded = report();
    reportsService['getReport'].mockReturnValue(of(loaded));
    const results = collect(effects.loadReport$);

    actions$.next(ReportsActions.loadReport({ id: 'r1' }));

    expect(reportsService['getReport']).toHaveBeenCalledWith('r1');
    expect(results).toEqual([ReportsActions.loadReportSuccess({ report: loaded, userId: 'u1' })]);
  });

  it('creates a report and forwards the canonical response', () => {
    const created = report();
    reportsService['createReport'].mockReturnValue(of(created));
    const results = collect(effects.createReport$);

    actions$.next(
      ReportsActions.createReport({
        request: {
          title: 'Leaking tap',
          description: 'The tap will not stop dripping.',
          category: 'plumbing',
          location: 'A-101',
          severity: 'High',
        },
      }),
    );

    expect(results).toEqual([
      ReportsActions.createReportSuccess({ report: created, userId: 'u1' }),
    ]);
  });

  it('edits, cancels and accepts reports through the shared service', () => {
    const updated = report({ title: 'Updated' });
    reportsService['updateReport'].mockReturnValue(of(updated));
    reportsService['cancelReport'].mockReturnValue(of(report({ status: 'Cancelled' })));
    reportsService['acceptReport'].mockReturnValue(of(report({ status: 'Accepted' })));

    const editResults = collect(effects.editReport$);
    const cancelResults = collect(effects.cancelReport$);
    const acceptResults = collect(effects.acceptReport$);

    actions$.next(ReportsActions.editReport({ id: 'r1', changes: { title: 'Updated' } }));
    actions$.next(ReportsActions.cancelReport({ id: 'r1' }));
    actions$.next(ReportsActions.acceptReport({ id: 'r1' }));

    expect(reportsService['updateReport']).toHaveBeenCalledWith('r1', { title: 'Updated' });
    expect(reportsService['cancelReport']).toHaveBeenCalledWith('r1');
    expect(reportsService['acceptReport']).toHaveBeenCalledWith('r1');
    expect(editResults).toEqual([
      ReportsActions.editReportSuccess({ report: updated, userId: 'u1' }),
    ]);
    expect(cancelResults).toHaveLength(1);
    expect(acceptResults).toHaveLength(1);
  });

  it('updates severity and report status through the report endpoint', () => {
    const updated = report({ severity: 'Critical', status: 'Accepted' });
    reportsService['updateSeverity'].mockReturnValue(of(updated));
    reportsService['updateReportStatus'].mockReturnValue(of(updated));

    const severityResults = collect(effects.updateSeverity$);
    const statusResults = collect(effects.updateReportStatus$);

    actions$.next(
      ReportsActions.updateSeverity({ id: 'r1', severity: 'Critical', comment: 'Escalated' }),
    );
    actions$.next(
      ReportsActions.updateReportStatus({ id: 'r1', status: 'Accepted', comment: 'Approved' }),
    );

    expect(reportsService['updateSeverity']).toHaveBeenCalledWith('r1', 'Critical', 'Escalated');
    expect(reportsService['updateReportStatus']).toHaveBeenCalledWith('r1', 'Accepted', 'Approved');
    expect(severityResults).toEqual([
      ReportsActions.updateSeveritySuccess({ report: updated, userId: 'u1' }),
    ]);
    expect(statusResults).toEqual([
      ReportsActions.updateReportStatusSuccess({ report: updated, userId: 'u1' }),
    ]);
  });

  it('reassigns a report with the UI janitor id', () => {
    const updated = report({ janitorId: 'jan-2', janitorName: 'Janitor Two' });
    reportsService['reassignReport'].mockReturnValue(of(updated));
    const results = collect(effects.reassignReport$);

    actions$.next(
      ReportsActions.reassignReport({
        id: 'r1',
        janitorId: 'jan-2',
        comment: 'Emergency',
      }),
    );

    expect(reportsService['reassignReport']).toHaveBeenCalledWith('r1', 'jan-2', 'Emergency');
    expect(results).toEqual([
      ReportsActions.reassignReportSuccess({ report: updated, userId: 'u1' }),
    ]);
  });

  it('resolves the active job for estimate, status and resume actions', () => {
    const active = report({ activeJobId: 'j1', janitorId: 'jan-1', status: 'Accepted' });
    store.setState({ reports: reportsState([active]) });
    const updated = report({ activeJobId: 'j1', status: 'Repair in progress' });
    reportsService['setTimeEstimate'].mockReturnValue(of(updated));
    reportsService['updateJobStatus'].mockReturnValue(of(updated));
    reportsService['resumeJob'].mockReturnValue(of(updated));

    const estimateResults = collect(effects.setTimeEstimate$);
    const statusResults = collect(effects.updateJobStatus$);
    const resumeResults = collect(effects.resumeReport$);

    actions$.next(
      ReportsActions.setTimeEstimate({ id: 'r1', minutes: 45, justification: 'Complex' }),
    );
    actions$.next(
      ReportsActions.updateJobStatus({ id: 'r1', status: 'Finished', comment: 'Done' }),
    );
    actions$.next(ReportsActions.resumeReport({ id: 'r1' }));

    expect(reportsService['setTimeEstimate']).toHaveBeenCalledWith('r1', 'j1', 45, 'Complex');
    expect(reportsService['updateJobStatus']).toHaveBeenCalledWith('r1', 'j1', 'Finished', 'Done');
    expect(reportsService['resumeJob']).toHaveBeenCalledWith('r1', 'j1');
    expect(estimateResults).toHaveLength(1);
    expect(statusResults).toHaveLength(1);
    expect(resumeResults).toHaveLength(1);
  });

  it('fails job actions cleanly when the report has no active job', () => {
    const results = collect(effects.setTimeEstimate$);
    const statusResults = collect(effects.updateJobStatus$);
    const resumeResults = collect(effects.resumeReport$);

    actions$.next(ReportsActions.setTimeEstimate({ id: 'r1', minutes: 45 }));
    actions$.next(ReportsActions.updateJobStatus({ id: 'r1', status: 'Finished' }));
    actions$.next(ReportsActions.resumeReport({ id: 'r1' }));

    expect(reportsService['setTimeEstimate']).not.toHaveBeenCalled();
    expect(reportsService['updateJobStatus']).not.toHaveBeenCalled();
    expect(reportsService['resumeJob']).not.toHaveBeenCalled();
    expect(results[0]).toEqual(
      ReportsActions.setTimeEstimateFailure({
        id: 'r1',
        error: 'This report has no active job to estimate.',
      }),
    );
    expect(statusResults[0]).toEqual(
      ReportsActions.updateJobStatusFailure({
        id: 'r1',
        error: 'This report has no active job to update.',
      }),
    );
    expect(resumeResults[0]).toEqual(
      ReportsActions.resumeReportFailure({
        id: 'r1',
        error: 'This report has no active job to resume.',
      }),
    );
  });
});
