import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { PAGE_SIZE, PAGE_SIZE_MAX, reportQuerySchema, type ReportQuery } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { toParams } from '../../../core/to-params';
import { reloadOnNews } from '../../../state/notifications/reload-on-news';
import { ReportsActions } from '../../../state/reports/reports.actions';
import {
  selectReportList,
  selectReportListError,
  selectReportListLoading,
} from '../../../state/reports/reports.selectors';
import { ReportCards } from '../../reports/report-cards/report-cards';

const DEFAULTS = reportQuerySchema.parse({ view: 'waiting' });

/** The reports a janitor can take. The page number is kept in the address. */
@Component({
  selector: 'app-job-list',
  imports: [MatPaginatorModule, MatProgressBarModule, ReportCards, TranslocoPipe],
  templateUrl: './job-list.html',
  styleUrl: './job-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });

  protected readonly query = computed(() => {
    // Someone may have changed the address by hand.
    const result = reportQuerySchema.safeParse({ ...this.params(), view: 'waiting' });
    return result.success ? result.data : DEFAULTS;
  });

  protected readonly list = this.store.selectSignal(selectReportList);
  protected readonly loading = this.store.selectSignal(selectReportListLoading);
  protected readonly error = this.store.selectSignal(selectReportListError);
  protected readonly pageSizes = [PAGE_SIZE, 50, PAGE_SIZE_MAX];

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => this.store.dispatch(ReportsActions.loadList({ query })));
    });
    reloadOnNews(() => {
      this.store.dispatch(ReportsActions.loadList({ query: this.query() }));
    });
  }

  protected change(change: Partial<ReportQuery>): void {
    const queryParams = toParams({ ...this.query(), ...change }, DEFAULTS);
    void this.router.navigate([], { queryParams, replaceUrl: true });
  }
}
