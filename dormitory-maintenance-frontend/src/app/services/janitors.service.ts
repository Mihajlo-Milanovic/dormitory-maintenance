import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '@services/api.service';
import { ApiUser } from '@models/user/api-user.model';
import { mapApiUser } from '@models/user/user.mapper';
import { JanitorFilters, JanitorListItem } from '@models/user/janitor.model';

interface ApiJanitorListItem extends ApiUser {
  isAvailable: boolean;
  currentJob: JanitorListItem['currentJob'];
}

@Injectable({
  providedIn: 'root',
})
export class JanitorsService {
  private readonly api = inject(ApiService);

  getJanitors(filters: JanitorFilters = {}): Observable<JanitorListItem[]> {
    const params: Record<string, string | boolean> = {};
    if (filters.specialization) params['specialization'] = filters.specialization;
    if (filters.available === true) params['available'] = true;
    if (filters.currentJobSeverity) params['currentJobSeverity'] = filters.currentJobSeverity;

    return this.api.get<ApiJanitorListItem[]>('users/janitors', params).pipe(
      map((janitors) =>
        janitors.map((janitor) => ({
          ...mapApiUser(janitor),
          isAvailable: janitor.isAvailable,
          currentJob: janitor.currentJob ?? null,
        })),
      ),
    );
  }
}
