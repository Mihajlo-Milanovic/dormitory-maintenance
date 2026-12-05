import { Component, OnInit, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportPage,
  selectReportsListStatus,
  selectReportsPage,
  selectReportsPageSize,
  selectReportsTotal,
} from '@store/reports/reports.selectors';
import { PageEvent } from '@angular/material/paginator';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ReportQuery } from '@models/report/report-query.model';

@Component({
  selector: 'app-my-jobs',
  standalone: true,
  imports: [CommonModule, RouterLink, MatPaginatorModule],
  templateUrl: './my-jobs.component.html',
  styleUrl: './my-jobs.component.css',
})
export class MyJobsComponent implements OnInit {
  private readonly store = inject(Store);

  protected readonly myJobs = this.store.selectSignal(selectReportPage);
  protected readonly total = this.store.selectSignal(selectReportsTotal);
  protected readonly page = this.store.selectSignal(selectReportsPage);
  protected readonly pageSize = this.store.selectSignal(selectReportsPageSize);
  private readonly listStatus = this.store.selectSignal(selectReportsListStatus);
  protected readonly loading = computed(
    () => this.listStatus() === 'init' || this.listStatus() === 'loading',
  );
  protected readonly pageSizeOptions = [10, 20, 50];

  constructor() {
    effect(() => {
      const total = this.total();
      const page = this.page();
      const lastPage = Math.max(1, Math.ceil(total / this.pageSize()));
      if (total > 0 && page > lastPage) {
        this.store.dispatch(
          ReportsActions.loadReports({ query: this.query(lastPage) }),
        );
      }
    });
  }

  ngOnInit(): void {
    this.store.dispatch(
      ReportsActions.loadReports({
        query: {
          assignedToMe: true,
          page: 1,
          pageSize: this.pageSize(),
          sortBy: 'createdAt',
          sortDir: 'desc',
        },
      }),
    );
  }

  onPageChange(event: PageEvent): void {
    // Changing the page size resets to the first page (standard table behavior).
    const page = event.pageSize !== this.pageSize() ? 1 : event.pageIndex + 1;
    this.store.dispatch(
      ReportsActions.loadReports({ query: this.query(page, event.pageSize) }),
    );
  }

  onResume(id: string): void {
    this.store.dispatch(ReportsActions.resumeReport({ id }));
  }

  private query(page = this.page(), pageSize = this.pageSize()): ReportQuery {
    return {
      assignedToMe: true,
      page,
      pageSize,
      sortBy: 'createdAt',
      sortDir: 'desc',
    };
  }
}
