import { Component, input } from '@angular/core';
import { MatModules } from '@app/core/ui/material-modules';
import { ReportSeverity, reportSeverityLabel } from '@models/report/report-severity.model';

@Component({
  imports: [...MatModules],
  selector: 'app-report-severity',
  styleUrl: 'report-severity.component.scss',
  templateUrl: 'report-severity.component.html',
})
export class ReportSeverityComponent {
  severity = input<ReportSeverity>();
  protected readonly reportSeverityLabel = reportSeverityLabel;
}
