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

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  styleUrl: 'report-detail.css',
  templateUrl: 'report-detail.html',
})
export class ReportDetail implements OnInit {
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
}
