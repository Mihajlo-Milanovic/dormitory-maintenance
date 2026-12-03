import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectJobsForJanitor,
  selectReportsListStatus,
} from '@store/reports/reports.selectors';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { filter, map, switchMap } from 'rxjs';

@Component({
  selector: 'app-my-jobs',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './my-jobs.component.html',
  styleUrl: './my-jobs.component.css',
})
export class MyJobsComponent implements OnInit {
  private readonly store = inject(Store);

  private readonly currentUser$ = this.store.select(selectCurrentUser);

  protected readonly myJobs$ = this.currentUser$.pipe(
    filter((user) => !!user),
    switchMap((user) => this.store.select(selectJobsForJanitor(user.id))),
  );
  protected readonly loading$ = this.store
    .select(selectReportsListStatus)
    .pipe(map((status) => status === 'idle' || status === 'loading'));

  ngOnInit(): void {
    this.store.dispatch(ReportsActions.loadReports({}));
  }

  onResume(id: string): void {
    this.store.dispatch(ReportsActions.resumeReport({ id }));
  }
}
