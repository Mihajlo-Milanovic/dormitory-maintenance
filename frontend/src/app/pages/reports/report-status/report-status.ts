import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ReportStatus as Status } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';

/** The status of a report. The colour only helps, because the text says the same. */
@Component({
  selector: 'app-report-status',
  imports: [TranslocoPipe],
  templateUrl: './report-status.html',
  styleUrl: './report-status.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportStatus {
  readonly status = input.required<Status>();
}
