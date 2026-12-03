import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';
import { SuppliesActions } from '@store/supplies/supplies.actions';
import {
  selectAllSupplyRequests,
  selectSuppliesListError,
  selectSuppliesListStatus,
} from '@store/supplies/supplies.selectors';
import { map } from 'rxjs';

@Component({
  selector: 'app-supply-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule],
  templateUrl: 'supply-queue.html',
  styleUrl: 'supply-queue.css',
})
export class SupplyQueue implements OnInit {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly supplyRequests$ = this.store.select(selectAllSupplyRequests);
  protected readonly loading$ = this.store
    .select(selectSuppliesListStatus)
    .pipe(map((status) => status === 'idle' || status === 'loading'));
  protected readonly error$ = this.store.select(selectSuppliesListError);

  protected supplyRequests: SupplyRequest[] = [];
  protected selectedStatusFilter = 'all';

  // Map to hold temporary arrival time inputs per supply request ID
  protected arrivalTimes: Record<string, string> = {};

  ngOnInit(): void {
    this.supplyRequests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => {
        this.supplyRequests = requests;
        requests.forEach((req) => {
          if (req.arrivalAt && this.arrivalTimes[req.id] === undefined) {
            this.arrivalTimes[req.id] = req.arrivalAt;
          }
        });
      });

    this.actions$
      .pipe(ofType(SuppliesActions.updateSupplyRequestFailure), takeUntilDestroyed(this.destroyRef))
      .subscribe(({ error }) => alert(error));

    this.loadSupplyRequests();
  }

  loadSupplyRequests(): void {
    this.store.dispatch(SuppliesActions.loadSupplyRequests());
  }

  setStatusFilter(status: string): void {
    this.selectedStatusFilter = status;
  }

  get filteredRequests(): SupplyRequest[] {
    if (this.selectedStatusFilter === 'all') return this.supplyRequests;
    return this.supplyRequests.filter(
      (r) => r.status.toLowerCase() === this.selectedStatusFilter.toLowerCase(),
    );
  }

  updateStatus(id: string, status: SupplyStatus): void {
    const arrivalAt = this.arrivalTimes[id];
    this.store.dispatch(
      SuppliesActions.updateSupplyRequest({ id, payload: { status, arrivalAt } }),
    );
  }
}
