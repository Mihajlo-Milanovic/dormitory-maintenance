import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ReportEvent } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../../core/localized-date.pipe';

/** The steps of a report, the oldest first, in the language of the reader. */
@Component({
  selector: 'app-report-history',
  imports: [LocalizedDatePipe, TranslocoPipe],
  templateUrl: './report-history.html',
  styleUrl: './report-history.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportHistory {
  readonly events = input.required<ReportEvent[]>();

  protected titleKey({ type, pauseReason }: ReportEvent): string {
    return pauseReason ? `reports.pauseReasons.${pauseReason}` : `reports.events.${type}`;
  }

  protected titleParams({ janitor }: ReportEvent): Record<string, string> {
    return { janitor: janitor ? `${janitor.firstName} ${janitor.lastName}` : '' };
  }
}
