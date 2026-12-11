import { Component, input } from '@angular/core';
import { BadgeComponent } from '@components/common/badge/badge.component';
import { MatCardHeader, MatCardTitle } from '@angular/material/card';
import { ReportSeverityComponent } from '@components/common/report/report-severity/report-severity.component';
import { reportStatusLabel } from '@models/report/report-status.model';
import { reportCategoryLabel } from '@models/report/report-category.model';
import { Report } from '@models/report/report.model';

@Component({
  imports: [BadgeComponent, MatCardHeader, MatCardTitle, ReportSeverityComponent],
  selector: 'app-report-header',
  styleUrl: 'report-header.component.scss',
  templateUrl: 'report-header.component.html',
})
export class ReportHeaderComponent {
  report = input<Report>();

  protected readonly reportStatusLabel = reportStatusLabel;
  protected readonly reportCategoryLabel = reportCategoryLabel;
}
