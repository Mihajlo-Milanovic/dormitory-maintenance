import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { ApiService } from '@services/api.service';
import { CreateReportRequest } from '@models/report/create-report-request.model';
import { Paginated } from '@models/common/paginated.model';
import { ReportQuery } from '@models/report/report-query.model';
import { ReportSeverity } from '@models/report/report-severity.model';
import { ReportStatus } from '@models/report/report-status.model';
import { Report } from '@models/report/report.model';
import {
  mapApiReport,
  mapApiReportPage,
  toApiCreateReportPayload,
  toApiReportQuery,
  toApiReportStatus,
} from '@models/report/report.mapper';

interface ApiJobResponse {
  id?: string;
  reportId?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private readonly api = inject(ApiService);

  getReports(query?: ReportQuery): Observable<Paginated<Report>> {
    return this.api
      .get<unknown>('reports', query ? toApiReportQuery(query) : undefined)
      .pipe(map(mapApiReportPage));
  }

  getReport(id: string): Observable<Report> {
    return this.api.get<unknown>(`reports/${id}`).pipe(map(mapApiReport));
  }

  createReport(payload: CreateReportRequest): Observable<Report> {
    return this.api.post<unknown>('reports', toApiCreateReportPayload(payload)).pipe(
      map(mapApiReport),
    );
  }

  updateReport(id: string, changes: Partial<CreateReportRequest>): Observable<Report> {
    return this.refreshAfter(
      id,
      this.api.patch<unknown>(`reports/${id}`, toApiUpdatePayload(changes)),
    );
  }

  cancelReport(id: string): Observable<Report> {
    return this.refreshAfter(id, this.api.post<unknown>(`reports/${id}/cancel`, {}));
  }

  acceptReport(id: string): Observable<Report> {
    return this.refreshAfter(id, this.api.post<ApiJobResponse>(`reports/${id}/accept`, {}));
  }

  updateSeverity(id: string, severity: ReportSeverity, comment?: string): Observable<Report> {
    return this.refreshAfter(
      id,
      this.api.patch<unknown>(`reports/${id}`, { severity, comment }),
    );
  }

  updateReportStatus(id: string, status: ReportStatus, comment?: string): Observable<Report> {
    return this.refreshAfter(
      id,
      this.api.patch<unknown>(`reports/${id}`, {
        status: toApiReportStatus(status),
        comment,
      }),
    );
  }

  reassignReport(id: string, janitorId?: string, comment?: string): Observable<Report> {
    return this.refreshAfter(
      id,
      this.api.post<unknown>(`reports/${id}/reassign`, {
        newJanitorId: janitorId,
        comment,
      }),
    );
  }

  setTimeEstimate(
    reportId: string,
    jobId: string,
    minutes: number,
    justification?: string,
  ): Observable<Report> {
    return this.refreshAfter(
      reportId,
      this.api.patch<unknown>(`jobs/${jobId}`, {
        estimateMinutes: minutes,
        comment: justification,
      }),
    );
  }

  updateJobStatus(
    reportId: string,
    jobId: string,
    status: ReportStatus,
    comment?: string,
  ): Observable<Report> {
    return this.refreshAfter(
      reportId,
      this.api.patch<unknown>(`jobs/${jobId}`, {
        status: toApiReportStatus(status),
        comment,
      }),
    );
  }

  resumeJob(reportId: string, jobId: string): Observable<Report> {
    return this.refreshAfter(
      reportId,
      this.api.patch<unknown>(`jobs/${jobId}`, { status: 'Repair_in_progress' }),
    );
  }

  private refreshAfter(reportId: string, request: Observable<unknown>): Observable<Report> {
    return request.pipe(switchMap(() => this.getReport(reportId)));
  }
}

function toApiUpdatePayload(changes: Partial<CreateReportRequest>): Record<string, unknown> {
  return {
    title: changes.title,
    description: changes.description,
    category: changes.category,
    location: changes.location,
    severity: changes.severity,
    attachments: changes.photoUrl ? [changes.photoUrl] : undefined,
  };
}
