import { Component, OnInit, inject, ViewChild, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { StudentReportActions } from '@store/student-reports/student-report.actions';
import {
  selectAllStudentReports,
  selectStudentReportError,
  selectStudentReportLoading,
} from '@store/student-reports/student-report.selectors';
import { MatModules } from '@app/core/ui/material-modules';
import { ReportSeverityComponent } from '@components/common/report-severity/report-severity.component';
import { ReportTableComponent } from '@components/common/report-table/report-table.component';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Report } from '@models/report/report.model';

@Component({
  selector: 'app-report-list',
  standalone: true,
  imports: [CommonModule, RouterLink, ...MatModules, ReportTableComponent],
  styleUrl: 'report-list.scss',
  templateUrl: 'report-list.html',
})
export class ReportList implements OnInit {
  private readonly store = inject(Store);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly reports$ = this.store.select(selectAllStudentReports);
  protected readonly loading$ = this.store.select(selectStudentReportLoading);
  protected readonly error$ = this.store.select(selectStudentReportError);

  dataSource = new MatTableDataSource<Report>();
  timeFormat = 'dd.MM.yyyy HH:mm';

  // Setter handles MatSort appearing/disappearing (e.g. inside @if).
  @ViewChild(MatSort)
  set sort(sort: MatSort) {
    this.dataSource.sort = sort;
  }

  ngOnInit(): void {
    this.store.dispatch(StudentReportActions.loadReports());

    this.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => (this.dataSource.data = reports));
  }

  protected retry(): void {
    this.store.dispatch(StudentReportActions.loadReports());
  }

  selectReport(report: Report): void {
    this.store.dispatch(StudentReportActions.loadReportDetail({ id: report.id }));
  }
}
