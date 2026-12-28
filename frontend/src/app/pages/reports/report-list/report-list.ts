import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CATEGORIES,
  PAGE_SIZE,
  PAGE_SIZE_MAX,
  REPORT_STATUSES,
  reportQuerySchema,
  SEVERITIES,
  type ReportQuery,
  type ReportView,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { map } from 'rxjs';
import { LocalizedDatePipe } from '../../../core/localized-date.pipe';
import { toParams } from '../../../core/to-params';
import { reloadOnNews } from '../../../state/notifications/reload-on-news';
import { ReportsActions } from '../../../state/reports/reports.actions';
import {
  selectReportList,
  selectReportListError,
  selectReportListLoading,
} from '../../../state/reports/reports.selectors';
import { ReportCards } from '../report-cards/report-cards';
import { ReportStatus } from '../report-status/report-status';

/**
 * The user's own reports, or all reports for the supervisor. The filters and the page number are
 * kept in the address.
 */
@Component({
  selector: 'app-report-list',
  imports: [
    LocalizedDatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    ReportCards,
    ReportStatus,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './report-list.html',
  styleUrl: './report-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParams, { requireSync: true });

  protected readonly view = this.route.snapshot.data['view'] as ReportView;
  private readonly defaults = reportQuerySchema.parse({ view: this.view });

  protected readonly query = computed(() => {
    // Someone may have changed the address by hand.
    const result = reportQuerySchema.safeParse({ ...this.params(), view: this.view });
    return result.success ? result.data : this.defaults;
  });
  protected readonly filtered = computed(() => {
    const { status, category, severity } = this.query();
    return !!(status ?? category ?? severity);
  });

  protected readonly list = this.store.selectSignal(selectReportList);
  protected readonly loading = this.store.selectSignal(selectReportListLoading);
  protected readonly error = this.store.selectSignal(selectReportListError);

  protected readonly statuses = REPORT_STATUSES;
  protected readonly categories = CATEGORIES;
  protected readonly severities = SEVERITIES;
  protected readonly pageSizes = [PAGE_SIZE, 50, PAGE_SIZE_MAX];
  protected readonly columns = [
    'title',
    'status',
    'severity',
    'category',
    'location',
    'reporter',
    'created',
  ];

  protected readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 799px)')
      .pipe(map(({ matches }) => matches)),
    { initialValue: false },
  );

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => this.store.dispatch(ReportsActions.loadList({ query })));
    });
    reloadOnNews(() => {
      this.store.dispatch(ReportsActions.loadList({ query: this.query() }));
    });
  }

  /** Any change of the filters starts again from the first page. */
  protected change(change: Partial<ReportQuery>): void {
    const queryParams = toParams({ ...this.query(), page: 1, ...change }, this.defaults);
    void this.router.navigate([], { queryParams, replaceUrl: true });
  }
}
