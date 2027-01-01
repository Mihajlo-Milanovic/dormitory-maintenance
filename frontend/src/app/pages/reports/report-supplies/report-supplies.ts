import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SupplyRequest } from '@dormitory/shared';
import { SupplyDetails } from '../../../shared/supply-details/supply-details';

/** All supply requests of a report, the newest first. */
@Component({
  selector: 'app-report-supplies',
  imports: [SupplyDetails],
  template: `
    @for (request of requests(); track request.id) {
      <app-supply-details [request]="request" />
    }
  `,
  styleUrl: './report-supplies.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportSupplies {
  readonly requests = input.required<SupplyRequest[]>();
}
