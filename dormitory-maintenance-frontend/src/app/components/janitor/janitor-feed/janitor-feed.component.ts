import { Component, DestroyRef, OnInit, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectActiveJobReport,
  selectReportPage,
  selectReportsListStatus,
  selectReportsPage,
  selectReportsPageSize,
  selectReportsSort,
  selectReportsTotal,
} from '@store/reports/reports.selectors';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { ReportCategory } from '@models/report/report-category.model';
import { ReportQuery } from '@models/report/report-query.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { PageEvent } from '@angular/material/paginator';
import { MatPaginatorModule } from '@angular/material/paginator';
import { Subject, debounceTime } from 'rxjs';

@Component({
  selector: 'app-janitor-feed',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, MatPaginatorModule],
  templateUrl: './janitor-feed.component.html',
  styleUrl: './janitor-feed.component.css',
})
export class JanitorFeedComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();

  protected readonly currentUser$ = this.store.select(selectCurrentUser);

  protected readonly reports = this.store.selectSignal(selectReportPage);
  protected readonly total = this.store.selectSignal(selectReportsTotal);
  protected readonly page = this.store.selectSignal(selectReportsPage);
  protected readonly pageSize = this.store.selectSignal(selectReportsPageSize);
  private readonly sort = this.store.selectSignal(selectReportsSort);
  private readonly listStatus = this.store.selectSignal(selectReportsListStatus);
  protected readonly loading = computed(
    () => this.listStatus() === 'init' || this.listStatus() === 'loading',
  );

  protected readonly activeJob = this.store.selectSignal(selectActiveJobReport);

  protected selectedCategory: ReportCategory | 'all' = 'all';
  protected selectedSeverity: ReportSeverity | 'all' = 'all';
  protected search = '';
  protected errorMessage: string | null = null;
  protected readonly pageSizeOptions = [10, 20, 50];

  constructor() {
    effect(() => {
      const total = this.total();
      const page = this.page();
      const lastPage = Math.max(1, Math.ceil(total / this.pageSize()));
      if (total > 0 && page > lastPage) this.reload(lastPage);
    });

    this.search$
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload(1));

    this.actions$
      .pipe(ofType(ReportsActions.acceptReportSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.store.dispatch(ReportsActions.loadActiveJob());
        this.reload();
      });

    this.actions$
      .pipe(ofType(ReportsActions.acceptReportFailure), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ error }) => (this.errorMessage = error));
  }

  ngOnInit(): void {
    this.store.dispatch(ReportsActions.loadActiveJob());
    this.store.dispatch(
      ReportsActions.loadReports({
        query: {
          ...this.query(),
          page: 1,
          sortBy: 'createdAt',
          sortDir: 'desc',
        },
      }),
    );
  }

  onPageChange(event: PageEvent): void {
    // Changing the page size resets to the first page (standard table behavior).
    const page = event.pageSize !== this.pageSize() ? 1 : event.pageIndex + 1;
    this.reload(page, event.pageSize);
  }

  onFilterChange(): void {
    this.reload(1);
  }

  onSearchChange(value: string): void {
    this.search = value;
    this.search$.next(value);
  }

  onAccept(reportId: string): void {
    if (this.activeJob()) {
      this.errorMessage =
        'You already have an active job. Complete or pause it before accepting a new one.';
      return;
    }
    this.errorMessage = null;
    this.store.dispatch(ReportsActions.acceptReport({ id: reportId }));
  }

  isSpecialized(reportCategory: ReportCategory, userSpecialization?: string): boolean {
    if (!userSpecialization) return false;
    return userSpecialization === 'other' || userSpecialization === reportCategory;
  }

  private reload(page = this.page(), pageSize = this.pageSize()): void {
    this.store.dispatch(ReportsActions.loadReports({ query: this.query({ page, pageSize }) }));
  }

  private query(overrides: Partial<ReportQuery> = {}): ReportQuery {
    return {
      status: 'Waiting',
      category: this.selectedCategory === 'all' ? undefined : this.selectedCategory,
      severity: this.selectedSeverity === 'all' ? undefined : this.selectedSeverity,
      search: this.search.trim() || undefined,
      page: this.page(),
      pageSize: this.pageSize(),
      sortBy: this.sort().by,
      sortDir: this.sort().dir,
      ...overrides,
    };
  }
}
