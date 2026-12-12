import { Component, OnInit, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportPage,
  selectReportsListError,
  selectReportsListStatus,
  selectReportsPage,
  selectReportsPageSize,
  selectReportsQuery,
  selectReportsSort,
  selectReportsTotal,
} from '@store/reports/reports.selectors';
import { MatModules } from '@app/core/ui/material-modules';
import { ReportTableComponent } from '@components/common/report/report-table/report-table.component';
import { toSignal } from '@angular/core/rxjs-interop';
import { Report } from '@models/report/report.model';
import { ReportSortField, SortDirection } from '@models/report/report-query.model';
import { map } from 'rxjs';

@Component({
  selector: 'app-report-list',
  standalone: true,
  imports: [CommonModule, RouterLink, ...MatModules, ReportTableComponent],
  styleUrl: 'report-list.scss',
  templateUrl: 'report-list.html',
})
export class ReportList implements OnInit {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly reports = this.store.selectSignal(selectReportPage);
  protected readonly total = this.store.selectSignal(selectReportsTotal);
  protected readonly page = this.store.selectSignal(selectReportsPage);
  protected readonly pageSize = this.store.selectSignal(selectReportsPageSize);
  protected readonly sort = this.store.selectSignal(selectReportsSort);
  private readonly query = this.store.selectSignal(selectReportsQuery);

  protected readonly loading = toSignal(
    this.store
      .select(selectReportsListStatus)
      .pipe(map((status) => status === 'init' || status === 'loading')),
    { initialValue: true },
  );
  protected readonly error = toSignal(this.store.select(selectReportsListError), {
    initialValue: null,
  });

  pageSizeOptions = [10, 20, 50];

  constructor() {
    // Clamp if the current page disappears (e.g. rows were deleted elsewhere).
    effect(() => {
      const total = this.total();
      const page = this.page();
      const pageSize = this.pageSize();
      const lastPage = Math.max(1, Math.ceil(total / pageSize));
      if (total > 0 && page > lastPage) {
        this.store.dispatch(
          ReportsActions.loadReports({ query: { ...this.query(), page: lastPage } }),
        );
      }
    });
  }

  ngOnInit(): void {
    this.store.dispatch(ReportsActions.loadReports({ query: {} }));
  }

  onPageChange(event: { pageIndex: number; pageSize: number }): void {
    // Changing the page size resets to the first page (standard table behavior).
    const page = event.pageSize !== this.pageSize() ? 1 : event.pageIndex + 1;
    this.store.dispatch(
      ReportsActions.loadReports({
        query: { ...this.query(), page, pageSize: event.pageSize },
      }),
    );
  }

  onSortChange(event: { active: ReportSortField; direction: SortDirection }): void {
    this.store.dispatch(
      ReportsActions.loadReports({
        query: { ...this.query(), page: 1, sortBy: event.active, sortDir: event.direction },
      }),
    );
  }

  selectReport(report: Report): void {
    this.store.dispatch(ReportsActions.loadReport({ id: report.id }));
    this.router.navigate(['/student/', report.id]);
  }
}
