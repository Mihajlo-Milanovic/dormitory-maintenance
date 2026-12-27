import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  accountQuerySchema,
  type Account,
  type AccountList,
  type AccountQuery,
  type AccountResult,
  type CreateAccount,
  type ImportResult,
  type MoveStudent,
  type Reactivate,
  type UpdateAccount,
} from '@dormitory/shared';
import type { Observable } from 'rxjs';

const DEFAULTS = accountQuerySchema.parse({});

/** A query as text for an address. Values that are missing or are the default are left out. */
export function toParams(query: Partial<AccountQuery>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(query)
      .filter(([, value]) => value !== undefined && value !== '')
      .filter(([name, value]) => value !== DEFAULTS[name as keyof AccountQuery])
      .map(([name, value]) => [name, String(value)]),
  );
}

@Injectable({ providedIn: 'root' })
export class AccountsApi {
  private readonly http = inject(HttpClient);

  list(query: AccountQuery): Observable<AccountList> {
    return this.http.get<AccountList>('/api/accounts', { params: toParams(query) });
  }

  get(id: string): Observable<Account> {
    return this.http.get<Account>(`/api/accounts/${id}`);
  }

  create(data: CreateAccount): Observable<AccountResult> {
    return this.http.post<AccountResult>('/api/accounts', data);
  }

  import(file: File): Observable<ImportResult> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<ImportResult>('/api/accounts/import', body);
  }

  update(id: string, data: UpdateAccount): Observable<AccountResult> {
    return this.http.patch<AccountResult>(`/api/accounts/${id}`, data);
  }

  deactivate(id: string): Observable<Account> {
    return this.http.post<Account>(`/api/accounts/${id}/deactivate`, {});
  }

  reactivate(id: string, roomId?: string): Observable<AccountResult> {
    const body: Reactivate = roomId === undefined ? {} : { roomId };
    return this.http.post<AccountResult>(`/api/accounts/${id}/reactivate`, body);
  }

  move(id: string, body: MoveStudent): Observable<Account> {
    return this.http.post<Account>(`/api/accounts/${id}/room`, body);
  }
}
