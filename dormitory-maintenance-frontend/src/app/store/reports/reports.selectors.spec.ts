import { Report } from '@models/report/report.model';
import { ReportStatus } from '@models/report/report-status.model';
import { User } from '@models/user/user.model';
import {
  selectActiveJob,
  selectAllReports,
  selectFinishedJobs,
  selectJanitorWorkload,
  selectJobsForJanitor,
  selectMyReports,
  selectOpenReports,
  selectPausedJobs,
  selectReportById,
  selectReportCountsByStatus,
  selectReportPage,
  selectReportsByStatus,
  selectReportsForReassignment,
  selectReportEntities,
  selectReportIds,
  selectReportsQuery,
  selectReportsTotal,
} from './reports.selectors';
import { ReportsState } from './reports.state';

function report(overrides: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    category: 'plumbing',
    location: 'A-101',
    severity: 'Medium',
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

function user(overrides: Partial<User> = {}): User {
  return {
    id: 'u1',
    email: 'user@example.test',
    name: 'User One',
    role: 'student',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function reportsFrom(reportList: Report[]): Report[] {
  const state: ReportsState = {
    entities: Object.fromEntries(reportList.map((item) => [item.id, item])),
    ids: reportList.map((item) => item.id),
    selectedReportId: null,
    activeJobId: null,
    listStatus: 'loaded',
    detailStatus: 'init',
    listError: null,
    detailError: null,
    listTotal: reportList.length,
    listPage: 1,
    listPageSize: 20,
    listSort: { by: 'createdAt', dir: 'desc' },
    listFilters: {},
    creating: false,
    savingIds: [],
    mutationError: null,
    ownerUserId: 'u1',
  };
  return selectAllReports.projector(
    selectReportEntities.projector(state),
    selectReportIds.projector(state),
  );
}

describe('reports selectors', () => {
  it('projects the current page and exposes page metadata as a query', () => {
    const reports = reportsFrom([report({ id: 'r1' }), report({ id: 'r2' })]);
    const state = {
      listTotal: 42,
      listPage: 2,
      listPageSize: 10,
      listSort: { by: 'severity', dir: 'asc' },
      listFilters: { status: 'Waiting' },
    } as ReportsState;

    expect(selectReportPage.projector(Object.fromEntries(reports.map((r) => [r.id, r])), ['r2', 'r1']).map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(selectReportsTotal.projector(state)).toBe(42);
    expect(selectReportsQuery.projector(state)).toEqual({
      status: 'Waiting',
      page: 2,
      pageSize: 10,
      sortBy: 'severity',
      sortDir: 'asc',
    });
  });

  it('projects only the current student reports', () => {
    const reports = reportsFrom([
      report({ id: 'r1', studentId: 's1' }),
      report({ id: 'r2', studentId: 's2' }),
    ]);

    expect(
      selectMyReports('s1')
        .projector(reports)
        .map((item) => item.id),
    ).toEqual(['r1']);
  });

  it('selects one report by id and the waiting feed', () => {
    const reports = reportsFrom([
      report({ id: 'r1', status: 'Waiting' }),
      report({ id: 'r2', status: 'Accepted' }),
      report({ id: 'r3', status: 'Waiting' }),
    ]);

    expect(
      selectReportById('r2').projector(Object.fromEntries(reports.map((item) => [item.id, item])))
        ?.id,
    ).toBe('r2');
    expect(selectOpenReports.projector(reports).map((item) => item.id)).toEqual(['r1', 'r3']);
    expect(
      selectReportsByStatus('Accepted')
        .projector(reports)
        .map((item) => item.id),
    ).toEqual(['r2']);
  });

  it('partitions a janitor jobs into active, paused and finished without overlap', () => {
    const reports = reportsFrom([
      report({ id: 'r1', janitorId: 'jan-1', status: 'Accepted' }),
      report({ id: 'r2', janitorId: 'jan-1', status: 'Waiting for supplies' }),
      report({ id: 'r3', janitorId: 'jan-1', status: 'Finished' }),
      report({ id: 'r4', janitorId: 'jan-2', status: 'Accepted' }),
      report({ id: 'r5', janitorId: 'jan-1', status: 'Cancelled' }),
    ]);

    const jobs = selectJobsForJanitor('jan-1').projector(reports);
    const active = selectActiveJob('jan-1').projector(jobs);
    const paused = selectPausedJobs('jan-1').projector(jobs);
    const finished = selectFinishedJobs('jan-1').projector(jobs);

    expect(jobs.map((item) => item.id)).toEqual(['r1', 'r2', 'r3']);
    expect(active?.id).toBe('r1');
    expect(paused.map((item) => item.id)).toEqual(['r2']);
    expect(finished.map((item) => item.id)).toEqual(['r3']);
    expect(
      new Set([active?.id, ...paused.map((item) => item.id), ...finished.map((item) => item.id)])
        .size,
    ).toBe(jobs.length);
  });

  it('orders reassignment candidates by severity and then age', () => {
    const reports = reportsFrom([
      report({ id: 'low-old', severity: 'Low', createdAt: '2026-01-01T00:00:00.000Z' }),
      report({ id: 'critical', severity: 'Critical', createdAt: '2026-01-05T00:00:00.000Z' }),
      report({ id: 'high', severity: 'High', createdAt: '2026-01-04T00:00:00.000Z' }),
      report({ id: 'high-new', severity: 'High', createdAt: '2026-01-06T00:00:00.000Z' }),
      report({ id: 'cancelled', severity: 'Critical', status: 'Cancelled' }),
    ]);

    expect(selectReportsForReassignment.projector(reports).map((item) => item.id)).toEqual([
      'critical',
      'high',
      'high-new',
      'low-old',
    ]);
  });

  it('counts reports by status', () => {
    const reports = reportsFrom([
      report({ id: 'r1', status: 'Waiting' }),
      report({ id: 'r2', status: 'Waiting' }),
      report({ id: 'r3', status: 'Finished' }),
    ]);

    const counts = selectReportCountsByStatus.projector(reports);
    const statuses: Record<ReportStatus, number> = {
      Waiting: 2,
      Accepted: 0,
      'Repair in progress': 0,
      'Waiting for supplies': 0,
      Finished: 1,
      Cancelled: 0,
    };
    expect(counts).toEqual(statuses);
  });

  it('combines users with reports without mutating either source', () => {
    const users = [
      user({ id: 'jan-1', name: 'Janitor One', role: 'janitor' }),
      user({ id: 'jan-2', name: 'Inactive Janitor', role: 'janitor', isActive: false }),
      user({ id: 's1', name: 'Student', role: 'student' }),
    ];
    const reports = reportsFrom([
      report({ id: 'r1', janitorId: 'jan-1', status: 'Repair in progress' }),
      report({ id: 'r2', janitorId: 'jan-1', status: 'Finished' }),
    ]);

    const workload = selectJanitorWorkload.projector(reports, users);

    expect(workload).toEqual([
      { janitorId: 'jan-1', janitorName: 'Janitor One', activeJobs: 1, totalJobs: 2 },
    ]);
    expect(users).toHaveLength(3);
    expect(reports).toHaveLength(2);
  });
});
