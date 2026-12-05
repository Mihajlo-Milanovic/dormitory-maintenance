import { Report } from '@models/report/report.model';
import { ReportsActions } from './reports.actions';
import { reportsReducer } from './reports.reducer';
import { initialReportsState, ReportsState } from './reports.state';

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

function stateWith(reports: Report[], overrides: Partial<ReportsState> = {}): ReportsState {
  return {
    ...initialReportsState,
    entities: Object.fromEntries(reports.map((item) => [item.id, item])),
    ids: reports.map((item) => item.id),
    ...overrides,
  };
}

describe('reportsReducer', () => {
  it('replaces the current page, keeps cached entities, and stores page metadata', () => {
    const previous = stateWith([report({ id: 'r1' }), report({ id: 'r2' })], {
      selectedReportId: 'r2',
      listStatus: 'loading',
    });

    const state = reportsReducer(
      previous,
      ReportsActions.loadReportsSuccess({
        reports: [report({ id: 'r2', title: 'Updated' }), report({ id: 'r3' })],
        total: 42,
        page: 2,
        pageSize: 20,
        userId: 'u1',
      }),
    );

    expect(state.ids).toEqual(['r2', 'r3']);
    // Cached for detail views even though it left the current page.
    expect(state.entities['r1']).toBeDefined();
    expect(state.entities['r2'].title).toBe('Updated');
    expect(state.selectedReportId).toBe('r2');
    expect(state.listStatus).toBe('loaded');
    expect(state.listTotal).toBe(42);
    expect(state.listPage).toBe(2);
    expect(state.listPageSize).toBe(20);
    expect(state.ownerUserId).toBe('u1');
  });

  it('stores the requested page, size, sort and filters while loading', () => {
    const state = reportsReducer(
      initialReportsState,
      ReportsActions.loadReports({
        query: {
          status: 'Waiting',
          category: 'plumbing',
          page: 3,
          pageSize: 50,
          sortBy: 'severity',
          sortDir: 'asc',
        },
      }),
    );

    expect(state.listStatus).toBe('loading');
    expect(state.listPage).toBe(3);
    expect(state.listPageSize).toBe(50);
    expect(state.listSort).toEqual({ by: 'severity', dir: 'asc' });
    expect(state.listFilters).toEqual({ status: 'Waiting', category: 'plumbing' });
  });

  it('tracks an active job without adding it to the current page ids', () => {
    const previous = stateWith([report({ id: 'r1' })], { ownerUserId: 'u1' });

    const state = reportsReducer(
      previous,
      ReportsActions.loadActiveJobSuccess({
        report: report({ id: 'active', status: 'Repair in progress' }),
        userId: 'u1',
      }),
    );

    expect(state.activeJobId).toBe('active');
    expect(state.ids).toEqual(['r1']);
    expect(state.entities['active']).toBeDefined();
  });

  it('upserts a detail without dropping other reports', () => {
    const previous = stateWith([report({ id: 'r1' })], { detailStatus: 'loading' });

    const state = reportsReducer(
      previous,
      ReportsActions.loadReportSuccess({
        report: report({ id: 'r2', title: 'Detail' }),
        userId: 'u1',
      }),
    );

    expect(state.ids).toEqual(['r2', 'r1']);
    expect(state.selectedReportId).toBe('r2');
    expect(state.detailStatus).toBe('loaded');
    expect(state.entities['r1']).toBeDefined();
  });

  it.each([
    ReportsActions.acceptReport({ id: 'r1' }),
    ReportsActions.cancelReport({ id: 'r1' }),
    ReportsActions.editReport({ id: 'r1', changes: { title: 'Changed' } }),
    ReportsActions.updateSeverity({ id: 'r1', severity: 'Critical' }),
    ReportsActions.updateReportStatus({ id: 'r1', status: 'Accepted' }),
    ReportsActions.reassignReport({ id: 'r1', janitorId: 'jan-2' }),
    ReportsActions.setTimeEstimate({ id: 'r1', minutes: 30 }),
    ReportsActions.updateJobStatus({ id: 'r1', status: 'Finished' }),
    ReportsActions.resumeReport({ id: 'r1' }),
  ])('tracks saving state for $type', (action) => {
    const started = reportsReducer(stateWith([report()]), action);
    expect(started.savingIds).toEqual(['r1']);

    const succeeded = reportsReducer(
      started,
      ReportsActions.updateReportStatusSuccess({
        report: report({ status: 'Accepted' }),
        userId: 'u1',
      }),
    );
    expect(succeeded.savingIds).toEqual([]);
    expect(succeeded.entities['r1'].status).toBe('Accepted');
    expect(succeeded.ids).toEqual(['r1']);
  });

  it('removes saving state and keeps entities on mutation failure', () => {
    const previous = {
      ...stateWith([report()]),
      savingIds: ['r1'],
    };

    const state = reportsReducer(
      previous,
      ReportsActions.acceptReportFailure({ id: 'r1', error: 'Conflict' }),
    );

    expect(state.savingIds).toEqual([]);
    expect(state.mutationError).toBe('Conflict');
    expect(state.entities['r1']).toBeDefined();
  });

  it('keeps entities and stores the error when a list load fails', () => {
    const previous = stateWith([report()]);

    const state = reportsReducer(
      previous,
      ReportsActions.loadReportsFailure({ error: 'Network down' }),
    );

    expect(state.listStatus).toBe('error');
    expect(state.listError).toBe('Network down');
    expect(state.entities['r1']).toBeDefined();
  });

  it('accepts create success and clears the creating flag', () => {
    const started = reportsReducer(initialReportsState, ReportsActions.createReport({
      request: {
        title: 'Leaking tap',
        description: 'The tap will not stop dripping.',
        category: 'plumbing',
        location: 'A-101',
        severity: 'High',
      },
    }));
    expect(started.creating).toBe(true);

    const state = reportsReducer(
      started,
      ReportsActions.createReportSuccess({ report: report(), userId: 'u1' }),
    );

    expect(state.creating).toBe(false);
    expect(state.entities['r1']).toBeDefined();
  });

  it('ignores results for another owner', () => {
    const previous = stateWith([report()], { ownerUserId: 'u1' });

    const state = reportsReducer(
      previous,
      ReportsActions.loadReportsSuccess({
        reports: [report({ id: 'r2' })],
        total: 1,
        page: 1,
        pageSize: 20,
        userId: 'u2',
      }),
    );

    expect(state).toBe(previous);
  });

  it('resets report state on logout', () => {
    const previous = stateWith([report()], {
      ownerUserId: 'u1',
      savingIds: ['r1'],
      mutationError: 'x',
    });

    expect(reportsReducer(previous, ReportsActions.resetReports())).toEqual(
      initialReportsState,
    );
  });
});
