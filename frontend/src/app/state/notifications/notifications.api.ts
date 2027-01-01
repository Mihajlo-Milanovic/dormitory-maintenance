import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { NotificationList, Paging } from '@dormitory/shared';
import type { Observable } from 'rxjs';
import { toParams } from '../../core/to-params';
import { FIRST_PAGE } from './notifications.reducer';

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpClient);

  list(paging: Paging): Observable<NotificationList> {
    return this.http.get<NotificationList>('/api/notifications', {
      params: toParams(paging, FIRST_PAGE),
    });
  }

  markAsRead(id: string): Observable<unknown> {
    return this.http.post(`/api/notifications/${id}/read`, {});
  }

  markAllAsRead(until: string): Observable<unknown> {
    return this.http.post('/api/notifications/read-all', { until });
  }
}
