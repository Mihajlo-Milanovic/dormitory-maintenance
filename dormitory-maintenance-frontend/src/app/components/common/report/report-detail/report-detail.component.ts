import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportById,
  selectReportsDetailError,
  selectReportsDetailStatus,
} from '@store/reports/reports.selectors';
import { filter, map, switchMap, tap } from 'rxjs';
import { MatCard, MatCardActions, MatCardContent } from '@angular/material/card';
import { ReportHeaderComponent } from '@components/common/report/report-header/report-header.component';
import { TimeFormatManager } from '@app/shared/util/time-format-manager';
import { BadgeComponent } from '@components/common/badge/badge.component';
import { selectCurrentUser } from '@store/auth/auth.selectors';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatIcon } from '@angular/material/icon';
import { MatButton } from '@angular/material/button';
import {
  reportSeverities,
  ReportSeverity,
  reportSeverityLabel,
} from '@models/report/report-severity.model';
import { toSignal } from '@angular/core/rxjs-interop';
import { LoadingContainerComponent } from '@components/common/loading/loading-container.component';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { FormsModule } from '@angular/forms';
import { AdjustSeverityFormComponent } from '@components/admin/adjust-severity-form/adjust-severity-form.component';
import { ReassignFormComponent } from '@components/admin/reassign-form/reassign-form.component';

@Component({
  selector: 'app-report-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatCard,
    ReportHeaderComponent,
    MatCardContent,
    BadgeComponent,
    MatCardActions,
    MatProgressSpinner,
    MatIcon,
    MatButton,
    LoadingContainerComponent,
    ErrorContainerComponent,
    FormsModule,
    AdjustSeverityFormComponent,
    ReassignFormComponent,
  ],
  styleUrl: 'report-detail.component.scss',
  templateUrl: 'report-detail.component.html',
})
export class ReportDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);

  private readonly currentUser = this.store.selectSignal(selectCurrentUser);
  private readonly report = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('id')),
      filter((id) => id !== null),
      switchMap((id) =>
        this.store.select(selectReportById(id)).pipe(
          tap((report) => {
            if (report == null) {
              this.store.dispatch(ReportsActions.loadReport({ id }));
            }
          }),
        ),
      ),
    ),
  );
  protected readonly loading = toSignal(
    this.store.select(selectReportsDetailStatus).pipe(map((status) => status === 'loading')),
  );
  protected readonly error = this.store.selectSignal(selectReportsDetailError);

  protected readonly timeFormat = TimeFormatManager.format;

  protected onCancelReport(id: string): void {
    if (confirm('Are you sure you want to cancel this report?')) {
      this.store.dispatch(ReportsActions.cancelReport({ id }));
    }
  }

  //
  //  Assignment and reassignment
  //

  private readonly showReassign = signal(false);
  openReassignDialog() {
    this.showEditSeverity.set(false);
    this.showReassign.set(true);
  }

  closeReassignDialog() {
    this.showReassign.set(false);
  }

  toggleReassignDialog() {
    if (this.showReassign()) this.closeReassignDialog();
    else this.openReassignDialog();
  }

  saveReAssignment(reportId: string, janitorId: string, comment: string) {
    this.store.dispatch(ReportsActions.reassignReport({ id: reportId, janitorId, comment }));
  }

  //
  //  Severity editing
  //

  private showEditSeverity = signal(false);
  openEditSeverityDialog() {
    this.showReassign.set(false);
    this.showEditSeverity.set(true);
  }

  closeEditSeverityDialog() {
    this.showEditSeverity.set(false);
  }

  toggleEditSeverityDialog() {
    if (this.showEditSeverity()) this.closeEditSeverityDialog();
    else this.openEditSeverityDialog();
  }

  saveSeverity(reportId: string, newSeverity: ReportSeverity, comment: string): void {
    this.store.dispatch(
      ReportsActions.updateSeverity({
        id: reportId,
        severity: newSeverity,
        comment,
      }),
    );
  }

  protected readonly event = event;
}
