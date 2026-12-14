import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@services/api.service';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';
import {
  mapApiSupply,
  mapApiSupplyList,
  toApiSupplyStatus,
} from '@models/supply.mapper';

export interface CreateSupplyItemPayload {
  item: string;
  quantity: number;
  unit?: string;
}

export interface CreateSupplyPayload {
  items: CreateSupplyItemPayload[];
  justification?: string;
}

@Injectable({
  providedIn: 'root',
})
export class SuppliesService {
  private readonly api = inject(ApiService);

  getSupplyRequests(): Observable<SupplyRequest[]> {
    return this.api.get<unknown[]>('supplies').pipe(map(mapApiSupplyList));
  }

  requestSupplies(jobId: string, payload: CreateSupplyPayload): Observable<SupplyRequest> {
    return this.api.post<unknown>(`jobs/${jobId}/supply-requests`, payload).pipe(
      map(mapApiSupply),
    );
  }

  updateSupplyRequest(
    id: string,
    payload: { status: SupplyStatus; arrivalAt?: string },
  ): Observable<SupplyRequest> {
    return this.api
      .patch<unknown>(`supplies/${id}`, {
        status: toApiSupplyStatus(payload.status),
        arrivalAt: payload.arrivalAt,
      })
      .pipe(map(mapApiSupply));
  }
}
