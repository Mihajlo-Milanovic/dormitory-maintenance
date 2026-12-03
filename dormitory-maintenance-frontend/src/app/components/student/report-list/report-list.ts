import { Component, OnInit, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectMyReports,
  selectReportsListError,
  selectReportsListStatus,
} from '@store/reports/reports.selectors';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { MatModules } from '@app/core/ui/material-modules';
import { ReportTableComponent } from '@components/common/report-table/report-table.component';
import { MatTableDataSource } from '@angular/material/table';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Report } from '@models/report/report.model';
import { filter, map, switchMap } from 'rxjs';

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
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentUser$ = this.store.select(selectCurrentUser);

  protected readonly reports$ = this.currentUser$.pipe(
    filter((user) => !!user),
    switchMap((user) => this.store.select(selectMyReports(user.id))),
  );
  protected readonly loading$ = this.store
    .select(selectReportsListStatus)
    .pipe(map((status) => status === 'idle' || status === 'loading'));
  protected readonly error$ = this.store.select(selectReportsListError);

  timeFormat = 'dd.MM.yyyy HH:mm';

  protected readonly dataSource = new MatTableDataSource<Report>([]);

  ngOnInit(): void {
    this.store.dispatch(ReportsActions.loadReports({}));

    this.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => (this.dataSource.data = reports));

    this.error$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        filter((error) => !!error),
      )
      .subscribe((error) => alert(error));
  }

  selectReport(report: Report): void {
    this.store.dispatch(ReportsActions.loadReport({ id: report.id }));
    this.router.navigate(['/student', report.id]);
  }
}
