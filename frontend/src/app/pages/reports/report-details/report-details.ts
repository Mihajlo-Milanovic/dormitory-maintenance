import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CATEGORIES,
  SEVERITIES,
  type ReportDetails as Details,
  type ReportView,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { LocalizedDatePipe } from '../../../core/localized-date.pipe';
import { selectUser } from '../../../core/session/session.selectors';
import { CommentDialog } from '../../../shared/comment-dialog/comment-dialog';
import { reloadOnNews } from '../../../state/notifications/reload-on-news';
import { ReportsActions } from '../../../state/reports/reports.actions';
import {
  selectReport,
  selectReportChanging,
  selectReportError,
  selectReportView,
} from '../../../state/reports/reports.selectors';
import { AssignDialog } from '../assign-dialog/assign-dialog';
import { EstimateDialog } from '../estimate-dialog/estimate-dialog';
import { ReportHistory } from '../report-history/report-history';
import { ReportStatus } from '../report-status/report-status';
import { ReportSupplies } from '../report-supplies/report-supplies';

/** Where each list is, and the key of its name. */
const LISTS: Readonly<
  Record<ReportView, { path: string; params?: { view: ReportView }; label: string }>
> = {
  own: { path: '/reports', label: 'reports.own' },
  current: { path: '/jobs', label: 'jobs.back.current' },
  waiting: { path: '/jobs', params: { view: 'waiting' }, label: 'reports.waiting' },
  earlier: { path: '/jobs', params: { view: 'earlier' }, label: 'jobs.back.earlier' },
  all: { path: '/reports/all', label: 'reports.all' },
};

/** The same page for all roles. The server says which actions the user can take. */
@Component({
  selector: 'app-report-details',
  imports: [
    LocalizedDatePipe,
    MatButtonModule,
    ReportHistory,
    ReportStatus,
    ReportSupplies,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './report-details.html',
  styleUrl: './report-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportDetails {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);
  private readonly user = this.store.selectSignal(selectUser);
  private readonly view = this.store.selectSignal(selectReportView);

  protected readonly report = this.store.selectSignal(selectReport);
  protected readonly error = this.store.selectSignal(selectReportError);
  protected readonly changing = this.store.selectSignal(selectReportChanging);

  /** The list from which the report was opened, or the main one of the role. */
  protected readonly back = computed(() => {
    const role = this.user()?.role;
    const main = role === 'janitor' ? 'current' : role === 'janitor_supervisor' ? 'all' : 'own';
    return LISTS[this.view() ?? main];
  });

  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
    const load = () => {
      this.store.dispatch(ReportsActions.loadReport({ id }));
    };
    load();
    reloadOnNews(load);
  }

  protected async accept({ id }: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'reports.acceptTitle',
        text: 'reports.acceptText',
        confirm: 'reports.actions.accept',
      }),
    );
    if (answer) {
      this.store.dispatch(ReportsActions.accept({ id, comment: answer.comment }));
    }
  }

  /** One action for starting, continuing and switching. */
  protected startTexts({ status }: Details): { title: string; confirm: string } {
    return status === 'accepted'
      ? { title: 'reports.startTitle', confirm: 'reports.actions.start' }
      : { title: 'reports.continueTitle', confirm: 'reports.continue' };
  }

  protected async start(report: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        ...this.startTexts(report),
        text: 'reports.startText',
      }),
    );
    if (answer) {
      this.store.dispatch(ReportsActions.start({ id: report.id, comment: answer.comment }));
    }
  }

  protected async finish({ id }: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'reports.finishTitle',
        text: 'reports.finishText',
        confirm: 'reports.actions.finish',
      }),
    );
    if (answer) {
      this.store.dispatch(ReportsActions.finish({ id, comment: answer.comment }));
    }
  }

  protected async setEstimate({ id, estimate }: Details): Promise<void> {
    const answer = await firstValueFrom(EstimateDialog.open(this.dialog, estimate));
    if (answer) {
      this.store.dispatch(ReportsActions.setEstimate({ id, ...answer }));
    }
  }

  protected async assign(report: Details): Promise<void> {
    const answer = await firstValueFrom(AssignDialog.open(this.dialog, report));
    if (answer) {
      this.store.dispatch(ReportsActions.assign({ id: report.id, ...answer }));
    }
  }

  protected async cancel({ id }: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'reports.cancelTitle',
        text: 'reports.cancelText',
        confirm: 'reports.actions.cancel',
        dismiss: 'reports.keep',
      }),
    );
    if (answer) {
      this.store.dispatch(ReportsActions.cancel({ id, comment: answer.comment }));
    }
  }

  protected async changeSeverity({ id, severity: current }: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'reports.actions.change_severity',
        confirm: 'reports.save',
        choice: {
          label: 'reports.severity',
          options: SEVERITIES.map((value) => ({ value, label: `reports.severities.${value}` })),
          current,
        },
      }),
    );
    if (answer) {
      const { choice: severity, comment } = answer;
      this.store.dispatch(ReportsActions.changeSeverity({ id, severity, comment }));
    }
  }

  protected async changeCategory({ id, category: current }: Details): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'reports.actions.change_category',
        confirm: 'reports.save',
        choice: {
          label: 'reports.category',
          options: CATEGORIES.map((value) => ({ value, label: `categories.${value}` })),
          current,
        },
      }),
    );
    if (answer) {
      const { choice: category, comment } = answer;
      this.store.dispatch(ReportsActions.changeCategory({ id, category, comment }));
    }
  }
}
