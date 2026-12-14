import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngrx/store';
import { ReportsActions } from '@store/reports/reports.actions';
import {
  selectReportById,
  selectReportsDetailStatus,
} from '@store/reports/reports.selectors';
import { SuppliesActions } from '@store/supplies/supplies.actions';
import { ReportStatus } from '@models/report/report-status.model';
import { map, switchMap } from 'rxjs';

@Component({
  selector: 'app-job-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './job-detail.component.html',
  styleUrl: './job-detail.component.css',
})
export class JobDetailComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);

  protected readonly job$ = this.route.paramMap.pipe(
    map((params) => params.get('id')),
    switchMap((id) => this.store.select(selectReportById(id ?? ''))),
  );
  protected readonly loading$ = this.store
    .select(selectReportsDetailStatus)
    .pipe(map((status) => status === 'loading'));

  protected jobId: string = '';
  protected timeEstimateMinutes: number = 30;
  protected estimateJustification: string = '';
  protected statusComment: string = '';

  protected showSupplyModal: boolean = false;
  protected supplyItems: { item: string; quantity: number; unit?: string }[] = [
    { item: '', quantity: 1 },
  ];
  protected supplyJustification: string = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.jobId = id;
      this.store.dispatch(ReportsActions.loadReport({ id }));
    }
  }

  onAccept(): void {
    this.store.dispatch(ReportsActions.acceptReport({ id: this.jobId }));
  }

  onSaveEstimate(): void {
    if (this.timeEstimateMinutes > 0) {
      this.store.dispatch(
        ReportsActions.setTimeEstimate({
          id: this.jobId,
          minutes: this.timeEstimateMinutes,
          justification: this.estimateJustification,
        }),
      );
    }
  }

  onUpdateStatus(status: ReportStatus): void {
    this.store.dispatch(
      ReportsActions.updateJobStatus({
        id: this.jobId,
        status,
        comment: this.statusComment,
      }),
    );
    this.statusComment = '';
  }

  addSupplyItem(): void {
    this.supplyItems = [...this.supplyItems, { item: '', quantity: 1 }];
  }

  removeSupplyItem(index: number): void {
    if (this.supplyItems.length === 1) {
      this.supplyItems = [{ item: '', quantity: 1 }];
      return;
    }
    this.supplyItems = this.supplyItems.filter((_, i) => i !== index);
  }

  onSubmitSupplyRequest(): void {
    const items = this.supplyItems
      .map((entry) => ({
        item: entry.item.trim(),
        quantity: entry.quantity,
        unit: entry.unit?.trim() || undefined,
      }))
      .filter((entry) => entry.item && entry.quantity > 0);

    if (items.length === 0) return;

    this.store.dispatch(
      SuppliesActions.requestSupplies({
        reportId: this.jobId,
        items,
        justification: this.supplyJustification.trim() || undefined,
      }),
    );
    this.showSupplyModal = false;
    this.supplyItems = [{ item: '', quantity: 1 }];
    this.supplyJustification = '';
  }
}
