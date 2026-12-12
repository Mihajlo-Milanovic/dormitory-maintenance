import { Component, input, output } from '@angular/core';
import { ReportSeverityComponent } from '@components/common/report/report-severity/report-severity.component';
import { MatModules } from '@app/core/ui/material-modules';
import { DatePipe } from '@angular/common';
import { Report } from '@models/report/report.model';
import { ReportSortField, SortDirection } from '@models/report/report-query.model';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { AppTimeFormat } from '@models/common/time-format.model';
import { TimeFormatManager } from '@app/shared/util/time-format-manager';

@Component({
  imports: [
    ...MatModules,
    ReportSeverityComponent,
    DatePipe,
    MatSort,
    MatSortHeader,
    MatPaginatorModule,
  ],
  selector: 'app-report-table',
  styleUrl: 'report-table.component.scss',
  templateUrl: 'report-table.component.html',
})
export class ReportTableComponent {
  /** The current server page. Never attach a paginator/sort to a data source. */
  readonly reports = input<Report[]>([]);
  readonly total = input(0);
  /** Material page indices are 0-based; the store uses 1-based pages. */
  readonly pageIndex = input(0);
  readonly pageSize = input(20);
  readonly pageSizeOptions = input<number[]>([10, 20, 50]);
  readonly sortActive = input<ReportSortField>('createdAt');
  readonly sortDirection = input<SortDirection>('desc');
  readonly loading = input(false);
  readonly emptyMessage = input('No reports');
  readonly dateFormat = TimeFormatManager.format;

  readonly selectedReport = output<Report>();
  readonly pageChange = output<{ pageIndex: number; pageSize: number }>();
  readonly sortChange = output<{ active: ReportSortField; direction: SortDirection }>();

  displayedColumns = ['severity', 'status', 'category', 'createdAt', 'updatedAt'];

  selectReport(report: Report): void {
    this.selectedReport.emit(report);
  }

  onPage(event: PageEvent): void {
    this.pageChange.emit({ pageIndex: event.pageIndex, pageSize: event.pageSize });
  }

  onSortChange(sort: Sort): void {
    if (!sort.direction) return;
    this.sortChange.emit({
      active: sort.active as ReportSortField,
      direction: sort.direction,
    });
  }
}
