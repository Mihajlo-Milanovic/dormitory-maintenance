import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@services/api.service';
import { ApiUser } from '@models/api-user.model';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';
import { Report, ReportSeverity } from '@models/report.model';
import { User } from '@models/user.model';
import { CsvImportResult } from '@models/csv-import-result.model';
import { mapApiUser, toCreateUserPayload, toUpdateUserPayload } from '@models/user.mapper';

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly api = inject(ApiService);

  getSupplyRequests(): Observable<SupplyRequest[]> {
    return this.api.get<SupplyRequest[]>('supplies');
  }

  updateSupplyRequest(
    id: string,
    payload: { status: SupplyStatus; arrivalAt?: string },
  ): Observable<SupplyRequest> {
    return this.api.patch<SupplyRequest>(`supplies/${id}`, payload);
  }

  getAllReports(): Observable<Report[]> {
    return this.api.get<Report[]>('reports');
  }

  reassignReport(reportId: string, janitorId: string): Observable<Report> {
    return this.api.post<Report>(`reports/${reportId}/reassign`, { janitorId });
  }

  updateSeverity(reportId: string, severity: ReportSeverity, comment?: string): Observable<Report> {
    return this.api.patch<Report>(`reports/${reportId}/severity`, { severity, comment });
  }

  getUsers(): Observable<User[]> {
    return this.api.get<ApiUser[]>('users').pipe(map((users) => users.map(mapApiUser)));
  }

  createUser(payload: Partial<User>): Observable<User> {
    return this.api.post<ApiUser>('users', toCreateUserPayload(payload)).pipe(map(mapApiUser));
  }

  importUsersCsv(csvData: string): Observable<CsvImportResult> {
    return this.api.post<CsvImportResult>('users/import', { csvData });
  }

  updateUser(id: string, payload: Partial<User>): Observable<User> {
    return this.api
      .patch<ApiUser>(`users/${id}`, toUpdateUserPayload(payload))
      .pipe(map(mapApiUser));
  }
}
