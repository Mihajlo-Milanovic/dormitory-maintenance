import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Report } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../../core/localized-date.pipe';
import { ReportStatus } from '../report-status/report-status';

/** Reports one below the other. Used on phones and in lists made first for phones. */
@Component({
  selector: 'app-report-cards',
  imports: [LocalizedDatePipe, ReportStatus, RouterLink, TranslocoPipe],
  templateUrl: './report-cards.html',
  styleUrl: './report-cards.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportCards {
  readonly reports = input.required<Report[]>();
}
