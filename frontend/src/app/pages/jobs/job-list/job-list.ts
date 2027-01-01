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
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  PAGE_SIZE,
  PAGE_SIZE_MAX,
  pagingSchema,
  reportQuerySchema,
  z,
  type ReportQuery,
} from '@dormitory/shared';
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

/** One tab for each. */
const VIEWS = ['current', 'waiting', 'earlier'] as const;

const DEFAULTS = reportQuerySchema.parse({ view: 'current' });
const addressSchema = pagingSchema.extend({ view: z.enum(VIEWS).default('current') });

/**
 * The jobs of a janitor, and the reports they can take. The tab and the page number are kept in
 * the address.
 */
@Component({
  selector: 'app-job-list',
  imports: [
    MatPaginatorModule,
    MatProgressBarModule,
    MatTabsModule,
    ReportCards,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './job-list.html',
  styleUrl: './job-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });

  protected readonly views = VIEWS;
  protected readonly query = computed<ReportQuery>(() => {
    // Someone may have changed the address by hand.
    const result = addressSchema.safeParse(this.params());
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
    void this.router.navigate([], { queryParams: this.address(change), replaceUrl: true });
  }

  /** The current address with a change. */
  protected address(change: Partial<ReportQuery>): Record<string, string> {
    return toParams({ ...this.query(), ...change }, DEFAULTS);
  }
}
