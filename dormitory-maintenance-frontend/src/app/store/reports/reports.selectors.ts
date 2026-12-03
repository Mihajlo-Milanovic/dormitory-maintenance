import { createFeatureSelector, createSelector } from '@ngrx/store';
import { Report } from '@models/report/report.model';
import { ReportStatus } from '@models/report/report-status.model';
import { reportSeverityWeight } from '@models/report/report-severity.model';
import { selectAllAdminUsers } from '@store/admin-users/admin-users.selectors';
import { ReportsState } from './reports.state';

export const selectReportsState = createFeatureSelector<ReportsState>('reports');

export const selectReportEntities = createSelector(selectReportsState, (state) => state.entities);
export const selectReportIds = createSelector(selectReportsState, (state) => state.ids);

export const selectAllReports = createSelector(
  selectReportEntities,
  selectReportIds,
  (entities, ids) => ids.map((id) => entities[id]).filter((report): report is Report => !!report),
);

export const selectReportById = (id: string) =>
  createSelector(selectReportEntities, (entities) => entities[id] ?? null);

export const selectSelectedReportId = createSelector(
  selectReportsState,
  (state) => state.selectedReportId,
);

export const selectSelectedReport = createSelector(
  selectReportEntities,
  selectSelectedReportId,
  (entities, id) => (id ? entities[id] ?? null : null),
);

export const selectReportsListStatus = createSelector(
  selectReportsState,
  (state) => state.listStatus,
);
export const selectReportsDetailStatus = createSelector(
  selectReportsState,
  (state) => state.detailStatus,
);
export const selectReportsListError = createSelector(selectReportsState, (state) => state.listError);
export const selectReportsDetailError = createSelector(
  selectReportsState,
  (state) => state.detailError,
);
export const selectReportsCreating = createSelector(selectReportsState, (state) => state.creating);
export const selectReportsSavingIds = createSelector(
  selectReportsState,
  (state) => state.savingIds,
);
export const selectReportsMutationError = createSelector(
  selectReportsState,
  (state) => state.mutationError,
);
export const selectReportsOwnerUserId = createSelector(
  selectReportsState,
  (state) => state.ownerUserId,
);

export const selectReportIsSaving = (id: string) =>
  createSelector(selectReportsSavingIds, (savingIds) => savingIds.includes(id));

export const selectMyReports = (userId: string) =>
  createSelector(selectAllReports, (reports) =>
    reports.filter((report) => report.studentId === userId),
  );

export const selectOpenReports = createSelector(selectAllReports, (reports) =>
  reports.filter((report) => report.status === 'Waiting'),
);

export const selectReportsByStatus = (status: ReportStatus) =>
  createSelector(selectAllReports, (reports) =>
    reports.filter((report) => report.status === status),
  );

export const selectJobsForJanitor = (userId: string) =>
  createSelector(selectAllReports, (reports) =>
    reports.filter(
      (report) => report.janitorId === userId && report.status !== 'Cancelled',
    ),
  );

export const selectMyJobs = selectJobsForJanitor;

export const selectActiveJob = (userId: string) =>
  createSelector(selectJobsForJanitor(userId), (jobs) =>
    jobs.find(
      (job) => job.status === 'Accepted' || job.status === 'Repair in progress',
    ) ?? null,
  );

export const selectPausedJobs = (userId: string) =>
  createSelector(selectJobsForJanitor(userId), (jobs) =>
    jobs.filter((job) => job.status === 'Waiting for supplies'),
  );

export const selectFinishedJobs = (userId: string) =>
  createSelector(selectJobsForJanitor(userId), (jobs) =>
    jobs.filter((job) => job.status === 'Finished'),
  );

const REASSIGNABLE_STATUSES: ReportStatus[] = [
  'Waiting',
  'Accepted',
  'Repair in progress',
  'Waiting for supplies',
];

export const selectReportsForReassignment = createSelector(selectAllReports, (reports) =>
  reports
    .filter((report) => REASSIGNABLE_STATUSES.includes(report.status))
    .slice()
    .sort(
      (a, b) =>
        reportSeverityWeight(b.severity) - reportSeverityWeight(a.severity) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    ),
);

export const selectReportCountsByStatus = createSelector(selectAllReports, (reports) => {
  const counts: Record<ReportStatus, number> = {
    Waiting: 0,
    Accepted: 0,
    'Repair in progress': 0,
    'Waiting for supplies': 0,
    Finished: 0,
    Cancelled: 0,
  };
  for (const report of reports) counts[report.status] += 1;
  return counts;
});

export interface JanitorWorkload {
  janitorId: string;
  janitorName: string;
  activeJobs: number;
  totalJobs: number;
}

export const selectJanitorWorkload = createSelector(
  selectAllReports,
  selectAllAdminUsers,
  (reports, users): JanitorWorkload[] =>
    users
      .filter((user) => user.role === 'janitor' && user.isActive)
      .map((user) => {
        const jobs = reports.filter(
          (report) => report.janitorId === user.id && report.status !== 'Cancelled',
        );
        return {
          janitorId: user.id,
          janitorName: user.name,
          activeJobs: jobs.filter(
            (report) =>
              report.status === 'Accepted' ||
              report.status === 'Repair in progress' ||
              report.status === 'Waiting for supplies',
          ).length,
          totalJobs: jobs.length,
        };
      }),
);
