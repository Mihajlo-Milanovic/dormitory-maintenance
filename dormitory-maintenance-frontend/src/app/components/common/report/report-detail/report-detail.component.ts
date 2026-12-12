import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportById,
  selectReportsDetailError,
  selectReportsDetailStatus,
} from '@store/reports/reports.selectors';
import { map, switchMap } from 'rxjs';
import { MatCard, MatCardContent } from '@angular/material/card';
import { ReportHeaderComponent } from '@components/common/report/report-header/report-header.component';
import { TimeFormatManager } from '@app/shared/util/time-format-manager';
import { BadgeComponent } from '@components/common/badge/badge.component';

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCard,
    ReportHeaderComponent,
    MatCardContent,
    BadgeComponent,
  ],
  styleUrl: 'report-detail.component.scss',
  templateUrl: 'report-detail.component.html',
})
export class ReportDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);

  protected readonly report$ = this.route.paramMap.pipe(
    map((params) => params.get('id')),
    switchMap((id) => this.store.select(selectReportById(id ?? ''))),
  );
  protected readonly loading$ = this.store
    .select(selectReportsDetailStatus)
    .pipe(map((status) => status === 'loading'));
  protected readonly error$ = this.store.select(selectReportsDetailError);

  private reportId: string | null = null;

  ngOnInit(): void {
    this.reportId = this.route.snapshot.paramMap.get('id');
    if (this.reportId) {
      this.store.dispatch(ReportsActions.loadReport({ id: this.reportId }));
    }
  }

  protected onCancelReport(id: string): void {
    if (confirm('Are you sure you want to cancel this report?')) {
      this.store.dispatch(ReportsActions.cancelReport({ id }));
    }
  }

  protected readonly timeFormat = TimeFormatManager.format;
}
