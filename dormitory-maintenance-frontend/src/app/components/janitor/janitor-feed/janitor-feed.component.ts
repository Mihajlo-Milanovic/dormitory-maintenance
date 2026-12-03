import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectActiveJob,
  selectOpenReports,
  selectReportsListStatus,
} from '@store/reports/reports.selectors';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { ReportCategory } from '@models/report/report-category.model';
import { filter, map, switchMap } from 'rxjs';

@Component({
  selector: 'app-janitor-feed',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './janitor-feed.component.html',
  styleUrl: './janitor-feed.component.css',
})
export class JanitorFeedComponent implements OnInit {
  private readonly store = inject(Store);

  protected readonly currentUser$ = this.store.select(selectCurrentUser);

  protected readonly openReports$ = this.store.select(selectOpenReports);
  protected readonly activeJob$ = this.currentUser$.pipe(
    filter((user) => !!user),
    switchMap((user) => this.store.select(selectActiveJob(user.id))),
  );
  protected readonly loading$ = this.store
    .select(selectReportsListStatus)
    .pipe(map((status) => status === 'idle' || status === 'loading'));

  protected selectedCategory: string = 'all';
  protected selectedSeverity: string = 'all';
  protected searchLocation: string = '';
  protected errorMessage: string | null = null;

  ngOnInit(): void {
    this.store.dispatch(ReportsActions.loadReports({}));
  }

  onAccept(reportId: string, activeJob: unknown): void {
    if (activeJob) {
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
}
