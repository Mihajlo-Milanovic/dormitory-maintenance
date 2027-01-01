import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SupplyRequest } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/localized-date.pipe';

/** What was requested and what has happened with it. */
@Component({
  selector: 'app-supply-details',
  imports: [LocalizedDatePipe, TranslocoPipe],
  templateUrl: './supply-details.html',
  styleUrl: './supply-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplyDetails {
  readonly request = input.required<SupplyRequest>();
}
