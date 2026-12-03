import { Component, input, output } from '@angular/core';
import { ReportSeverityComponent } from '@components/common/report-severity/report-severity.component';
import { MatModules } from '@app/core/ui/material-modules';
import { DatePipe } from '@angular/common';
import { Report } from '@models/report/report.model';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

@Component({
  imports: [...MatModules, ReportSeverityComponent, DatePipe, MatSort, MatSortHeader],
  selector: 'app-report-table',
  styleUrl: 'report-table.component.scss',
  templateUrl: 'report-table.component.html',
})
export class ReportTableComponent {
  readonly dataSource = input.required<MatTableDataSource<Report>>();
  readonly dateFormat = input<string>();
  readonly selectedReport = output<Report>();

  displayedColumns = ['severity', 'status', 'category', 'createdAt', 'updatedAt'];

  selectReport(report: Report): void {
    this.selectedReport.emit(report);
  }
}
