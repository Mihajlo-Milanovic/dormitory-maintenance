import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  pagingSchema,
  type OrderSupplies,
  type Paging,
  type RejectSupplies,
  type SupplyRequestInList,
  type SupplyRequestList,
} from '@dormitory/shared';
import type { Observable } from 'rxjs';
import { toParams } from '../../core/to-params';

const DEFAULTS = pagingSchema.parse({});

@Injectable({ providedIn: 'root' })
export class SupplyRequestsApi {
  private readonly http = inject(HttpClient);

  list(query: Paging): Observable<SupplyRequestList> {
    return this.http.get<SupplyRequestList>('/api/supply-requests', {
      params: toParams(query, DEFAULTS),
    });
  }

  order(id: string, body: OrderSupplies): Observable<SupplyRequestInList> {
    return this.http.post<SupplyRequestInList>(`/api/supply-requests/${id}/order`, body);
  }

  deliver(id: string): Observable<SupplyRequestInList> {
    return this.http.post<SupplyRequestInList>(`/api/supply-requests/${id}/deliver`, {});
  }

  reject(id: string, body: RejectSupplies): Observable<SupplyRequestInList> {
    return this.http.post<SupplyRequestInList>(`/api/supply-requests/${id}/reject`, body);
  }
}
