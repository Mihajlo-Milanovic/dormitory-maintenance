import { adminReportsReducer } from './admin-reports.reducer';
import { AdminReportsActions } from './admin-reports.actions';
import { initialAdminReportsState } from './admin-reports.state';
import { Report } from '@models/report/report.model';

describe('adminReportsReducer', () => {
  const report = (overrides: Partial<Report> = {}): Report =>
    ({
      id: 'r1',
      title: 'T',
      description: 'D',
      category: 'plumbing',
      location: 'L',
      severity: 'Medium',
      status: 'Waiting',
      studentId: 's1',
      studentName: 'S',
      events: [],
      createdAt: 'x',
      updatedAt: 'x',
      ...overrides,
    }) as Report;

  it('loads reports', () => {
    const loading = adminReportsReducer(
      initialAdminReportsState,
      AdminReportsActions.loadReports(),
    );
    expect(loading.loading).toBe(true);
    const loaded = adminReportsReducer(
      loading,
      AdminReportsActions.loadReportsSuccess({ reports: [report()] }),
    );
    expect(loaded.reports.length).toBe(1);
  });

  it('tracks saving and replaces report on severity success', () => {
    const prev = { ...initialAdminReportsState, reports: [report()] };
    const saving = adminReportsReducer(
      prev,
      AdminReportsActions.updateSeverity({ reportId: 'r1', severity: 'High' }),
    );
    expect(saving.savingIds).toEqual(['r1']);
    const done = adminReportsReducer(
      saving,
      AdminReportsActions.updateSeveritySuccess({ report: report({ severity: 'High' }) }),
    );
    expect(done.savingIds).toEqual([]);
    expect(done.reports[0].severity).toBe('High');
  });

  it('handles reassign success and failure', () => {
    const prev = { ...initialAdminReportsState, reports: [report()], savingIds: ['r1'] };
    const ok = adminReportsReducer(
      prev,
      AdminReportsActions.reassignReportSuccess({ report: report({ janitorId: 'j1' }) }),
    );
    expect(ok.reports[0].janitorId).toBe('j1');
    const fail = adminReportsReducer(
      prev,
      AdminReportsActions.reassignReportFailure({ reportId: 'r1', error: 'bad' }),
    );
    expect(fail.savingIds).toEqual([]);
    expect(fail.mutationError).toBe('bad');
  });
});
