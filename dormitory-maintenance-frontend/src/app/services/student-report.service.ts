import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@services/api.service';
import { Report } from '@models/report/report.model';
import { CreateReportRequest } from '@models/report/create-report-request.model';

@Injectable({
  providedIn: 'root',
})
export class StudentReportService {
  private readonly api = inject(ApiService);

  getMyReports(): Observable<Report[]> {
    return this.api.get<Report[]>('reports/');
  }

  getReportById(id: string): Observable<Report> {
    return this.api.get<Report>(`reports/${id}`);
  }

  createReport(payload: CreateReportRequest): Observable<Report> {
    return this.api.post<Report>('reports', payload);
  }

  updateReport(id: string, payload: Partial<CreateReportRequest>): Observable<Report> {
    return this.api.patch<Report>(`reports/${id}`, payload);
  }

  cancelReport(id: string): Observable<Report> {
    return this.api.post<Report>(`reports/${id}/cancel`, {});
  }
}
