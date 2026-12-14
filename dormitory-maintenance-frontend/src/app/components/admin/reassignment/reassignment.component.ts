import { Component, DestroyRef, OnInit, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, map } from 'rxjs';
import { Report } from '@models/report/report.model';
import { User } from '@models/user/user.model';
import { JanitorSpecialization, specializationLabel } from '@models/janitor-specialication.model';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportPage,
  selectReportsListError,
  selectReportsListStatus,
  selectReportsPage,
  selectReportsPageSize,
  selectReportsTotal,
} from '@store/reports/reports.selectors';
import { PageEvent } from '@angular/material/paginator';
import { MatPaginatorModule } from '@angular/material/paginator';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import {
  selectActiveJanitors,
  selectAdminUsersError,
  selectAdminUsersLoading,
} from '@store/admin-users/admin-users.selectors';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { InfoContainerComponent } from '@components/common/info/info-container.component';
import { ReportBriefCard } from '@components/common/report/report-brief-card/report-brief-card.component';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

@Component({
  selector: 'app-reassignment',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatPaginatorModule,
    ErrorContainerComponent,
    InfoContainerComponent,
    ReportBriefCard,
  ],
  templateUrl: 'reassignment.component.html',
  styleUrl: 'reassignment.component.scss',
})
export class ReassignmentComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly reports = this.store.selectSignal(selectReportPage);
  protected readonly total = this.store.selectSignal(selectReportsTotal);
  protected readonly page = this.store.selectSignal(selectReportsPage);
  protected readonly pageSize = this.store.selectSignal(selectReportsPageSize);
  protected readonly pageSizeOptions = [10, 20, 50];
  protected readonly janitors$ = this.store.select(selectActiveJanitors);
  private readonly listStatus = this.store.selectSignal(selectReportsListStatus);
  protected readonly reportsLoading = computed(
    () => this.listStatus() === 'init' || this.listStatus() === 'loading',
  );
  protected readonly loading$ = combineLatest([
    this.store.select(selectReportsListStatus),
    this.store.select(selectAdminUsersLoading),
  ]).pipe(map(([reportsStatus, usersLoading]) => reportsStatus === 'init' || usersLoading));
  protected readonly error$ = combineLatest([
    this.store.select(selectReportsListError),
    this.store.select(selectAdminUsersError),
  ]).pipe(map(([reportsError, usersError]) => reportsError ?? usersError));

  protected janitors: User[] = [];

  // Severity editing state
  protected editingSeverityReportId: string | null = null;
  protected selectedSeverity: ReportSeverity = 'Medium';
  protected severityComment = '';

  // Reassignment state
  protected reassigningReportId: string | null = null;
  protected selectedJanitorId = '';

  constructor() {
    effect(() => {
      const total = this.total();
      const page = this.page();
      const lastPage = Math.max(1, Math.ceil(total / this.pageSize()));
      if (total > 0 && page > lastPage) this.loadData(lastPage);
    });
  }

  ngOnInit(): void {
    this.janitors$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((janitors) => {
      this.janitors = janitors;
    });

    this.actions$
      .pipe(ofType(ReportsActions.updateSeveritySuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ report }) => {
        if (this.editingSeverityReportId === report.id) this.editingSeverityReportId = null;
        this.loadData();
      });

    this.actions$
      .pipe(ofType(ReportsActions.reassignReportSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ report }) => {
        if (this.reassigningReportId === report.id) this.reassigningReportId = null;
        alert('Job successfully reassigned.');
        this.loadData();
      });

    this.actions$
      .pipe(
        ofType(ReportsActions.updateSeverityFailure, ReportsActions.reassignReportFailure),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ error }) => alert(error));

    this.loadData(1);
  }

  loadData(page = this.page(), pageSize = this.pageSize()): void {
    this.store.dispatch(
      ReportsActions.loadReports({
        query: {
          reassignable: true,
          page,
          pageSize,
          sortBy: 'severity',
          sortDir: 'desc',
        },
      }),
    );
    this.store.dispatch(AdminUsersActions.loadUsers());
  }

  onPageChange(event: PageEvent): void {
    // Changing the page size resets to the first page (standard table behavior).
    const page = event.pageSize !== this.pageSize() ? 1 : event.pageIndex + 1;
    this.loadData(page, event.pageSize);
  }

  startEditSeverity(report: Report): void {
    this.editingSeverityReportId = report.id;
    this.selectedSeverity = report.severity;
    this.severityComment = '';
  }

  cancelEditSeverity(): void {
    this.editingSeverityReportId = null;
  }

  saveSeverity(reportId: string): void {
    this.store.dispatch(
      ReportsActions.updateSeverity({
        id: reportId,
        severity: this.selectedSeverity,
        comment: this.severityComment,
      }),
    );
  }

  startReassign(report: Report): void {
    this.reassigningReportId = report.id;
    this.selectedJanitorId = '';
  }

  cancelReassign(): void {
    this.reassigningReportId = null;
  }

  confirmReassign(reportId: string): void {
    if (!this.selectedJanitorId) {
      alert('Please select a janitor.');
      return;
    }
    this.store.dispatch(
      ReportsActions.reassignReport({ id: reportId, janitorId: this.selectedJanitorId }),
    );
  }

  protected janitorSpecializations(janitor: User): JanitorSpecialization[] {
    return janitor.specializations?.length ? janitor.specializations : [];
  }

  protected specializationText(janitor: User): string {
    const labels = this.janitorSpecializations(janitor).map((spec) => specializationLabel(spec));
    return labels.length ? labels.join(', ') : 'No specialization';
  }

  // Suggest best candidate janitor for a report based on specialization and workload
  getSuggestedJanitor(report: Report): User | undefined {
    const matchingJanitors = this.janitors.filter((j) => {
      const specializations = this.janitorSpecializations(j);
      return specializations.includes(report.category) || specializations.includes('other');
    });
    if (matchingJanitors.length > 0) return matchingJanitors[0];
    return this.janitors[0];
  }

  protected readonly MatIcon = MatIcon;
}
