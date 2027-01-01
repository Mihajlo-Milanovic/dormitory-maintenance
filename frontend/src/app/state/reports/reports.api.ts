import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  pagingSchema,
  type AssignJob,
  type AvailableJanitor,
  type CancelReport,
  type ChangeCategory,
  type ChangeSeverity,
  type CreateReport,
  type JobStep,
  type ReportDetails,
  type ReportList,
  type ReportQuery,
  type RequestSupplies,
  type SetEstimate,
  type UpdateReport,
} from '@dormitory/shared';
import type { Observable } from 'rxjs';
import { toParams } from '../../core/to-params';

const DEFAULTS = pagingSchema.parse({});

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);

  list(query: ReportQuery): Observable<ReportList> {
    return this.http.get<ReportList>('/api/reports', { params: toParams(query, DEFAULTS) });
  }

  get(id: string): Observable<ReportDetails> {
    return this.http.get<ReportDetails>(`/api/reports/${id}`);
  }

  create(data: CreateReport): Observable<ReportDetails> {
    return this.http.post<ReportDetails>('/api/reports', data);
  }

  update(id: string, data: UpdateReport): Observable<ReportDetails> {
    return this.http.patch<ReportDetails>(`/api/reports/${id}`, data);
  }

  cancel(id: string, body: CancelReport): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/cancel`, body);
  }

  changeSeverity(id: string, body: ChangeSeverity): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/severity`, body);
  }

  changeCategory(id: string, body: ChangeCategory): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/category`, body);
  }

  accept(id: string, body: JobStep): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/accept`, body);
  }

  start(id: string, body: JobStep): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/start`, body);
  }

  finish(id: string, body: JobStep): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/finish`, body);
  }

  requestSupplies(id: string, data: RequestSupplies): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/supply-requests`, data);
  }

  /** Who can get the job. */
  janitors(id: string): Observable<AvailableJanitor[]> {
    return this.http.get<AvailableJanitor[]>(`/api/reports/${id}/janitors`);
  }

  assign(id: string, body: AssignJob): Observable<ReportDetails> {
    return this.http.post<ReportDetails>(`/api/reports/${id}/assign`, body);
  }

  setEstimate(id: string, body: SetEstimate): Observable<ReportDetails> {
    return this.http.put<ReportDetails>(`/api/reports/${id}/estimate`, body);
  }
}
