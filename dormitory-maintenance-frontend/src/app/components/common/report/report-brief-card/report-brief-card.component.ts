import { Component, inject, input } from '@angular/core';
import { Report } from '@models/report/report.model';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatList } from '@angular/material/list';
import { DatePipe } from '@angular/common';
import { TimeFormatManager } from '@app/shared/util/time-format-manager';
import { Router } from '@angular/router';
import { ReportHeaderComponent } from '@components/common/report/report-header/report-header.component';

@Component({
  imports: [MatCard, MatCardContent, MatList, DatePipe, ReportHeaderComponent],
  selector: 'app-report-brief-card',
  styleUrl: 'report-brief-card.component.scss',
  templateUrl: 'report-brief-card.component.html',
})
export class ReportBriefCard {
  router = inject(Router);
  report = input<Report>();

  protected readonly timeFormat = TimeFormatManager.format;

  selectReport(report: Report) {
    this.router.navigate(['admin/report/', report.id]);
  }
}
