import { Component, inject, input, output, Output } from '@angular/core';
import { ReportSeverityComponent } from '@components/common/report-severity/report-severity.component';
import { MatModules } from '@app/core/ui/material-modules';
import { Store } from '@ngrx/store';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Report } from '@models/report/report.model';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { reportSeverityWeight } from '@models/report/report-severity.model';
import { MatTableDataSource } from '@angular/material/table';

@Component({
  imports: [...MatModules, ReportSeverityComponent, DatePipe, MatSort, MatSortHeader],
  selector: 'app-report-table',
  styleUrl: 'report-table.component.scss',
  templateUrl: 'report-table.component.html',
})
export class ReportTableComponent {
  reportsDataSource = input<MatTableDataSource<Report>>();
  dateFormat = input<string>();
  selectedReport = output<Report>();

  selectReport(report: Report) {
    return this.selectedReport.emit(report);
  }

  displayedColumns = ['severity', 'status', 'category', 'createdAt', 'updatedAt'];
}
