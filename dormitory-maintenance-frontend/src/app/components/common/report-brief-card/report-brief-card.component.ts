import { Component, inject, input, signal } from '@angular/core';
import { Report } from '@models/report/report.model';
import {
  MatCard,
  MatCardActions,
  MatCardContent,
  MatCardHeader,
  MatCardTitle,
} from '@angular/material/card';
import { ReportSeverityComponent } from '@components/common/report-severity/report-severity.component';
import { BadgeComponent } from '@components/common/badge/badge.component';
import { reportStatusLabel } from '@models/report/report-status.model';
import { reportCategoryLabel } from '@models/report/report-category.model';
import {
  MatExpansionPanel,
  MatExpansionPanelDescription,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import { MatList } from '@angular/material/list';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { DatePipe } from '@angular/common';
import { format } from 'vitest/internal/browser';
import { AppTimeFormat } from '@models/common/time-format.model';
import { TimeFormatManager } from '@app/shared/util/time-format-manager';
import { ReportsActions } from '@store/reports/reports.actions';
import { Router } from '@angular/router';

@Component({
  imports: [
    MatCard,
    MatCardHeader,
    ReportSeverityComponent,
    MatCardContent,
    BadgeComponent,
    MatCardTitle,
    MatList,
    DatePipe,
  ],
  selector: 'app-report-brief-card',
  styleUrl: 'report-brief-card.component.scss',
  templateUrl: 'report-brief-card.component.html',
})
export class ReportBriefCard {
  router = inject(Router);
  report = input<Report>();
  protected readonly reportStatusLabel = reportStatusLabel;
  protected readonly reportCategoryLabel = reportCategoryLabel;

  protected readonly timeFormat = TimeFormatManager.format;

  selectReport(report: Report) {
    // this.store.dispatch(ReportsActions.loadReport({ id: report.id }));
    this.router.navigate(['admin/report/', report.id]);
  }
}
