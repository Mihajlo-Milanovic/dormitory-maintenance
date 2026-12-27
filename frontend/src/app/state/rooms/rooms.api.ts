import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { CreateRoom, Room, RoomDetails, UpdateRoom } from '@dormitory/shared';
import type { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class RoomsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<Room[]> {
    return this.http.get<Room[]>('/api/rooms');
  }

  get(id: string): Observable<RoomDetails> {
    return this.http.get<RoomDetails>(`/api/rooms/${id}`);
  }

  create(data: CreateRoom): Observable<Room> {
    return this.http.post<Room>('/api/rooms', data);
  }

  update(id: string, data: UpdateRoom): Observable<Room> {
    return this.http.patch<Room>(`/api/rooms/${id}`, data);
  }
}
