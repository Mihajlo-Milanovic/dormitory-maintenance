import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@services/api.service';
import { ApiUser } from '@models/api-user.model';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';
import { Report } from '@models/report/report.model';
import { User } from '@models/user.model';
import { CsvImportResult } from '@models/csv-import-result.model';
import { mapApiUser, toCreateUserPayload, toUpdateUserPayload } from '@models/user.mapper';
import { ReportSeverity } from '@models/report/report-severity.model';

export interface InviteUserResult {
  message: string;
  emailSent: boolean;
  user: { id: string; email: string };
}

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
    return this.createUserWithInvite(payload).pipe(map(({ user }) => user));
  }

  /** Creates the user and reports whether the activation email was delivered. */
  createUserWithInvite(payload: Partial<User>): Observable<{ user: User; emailSent: boolean }> {
    return this.api
      .post<ApiUser & { emailSent?: boolean }>('users', toCreateUserPayload(payload))
      .pipe(
        map((raw) => ({
          user: mapApiUser(raw),
          emailSent: raw.emailSent ?? true,
        })),
      );
  }

  importUsersCsv(csvData: string): Observable<CsvImportResult> {
    return this.api.post<CsvImportResult>('users/import', { csvData });
  }

  updateUser(id: string, payload: Partial<User>): Observable<User> {
    return this.api
      .patch<ApiUser>(`users/${id}`, toUpdateUserPayload(payload))
      .pipe(map(mapApiUser));
  }

  /** Re-sends the one-time activation email for a never-activated user. */
  resendActivationEmail(id: string): Observable<InviteUserResult> {
    return this.api.post<InviteUserResult>(`users/${id}/invite`, {});
  }
}
