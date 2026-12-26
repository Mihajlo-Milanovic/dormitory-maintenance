import type { Routes } from '@angular/router';
import { provideRooms } from '../../state/rooms/provide-rooms';

const loadForm = () => import('./room-form/room-form').then((file) => file.RoomForm);

export const roomsRoutes: Routes = [
  {
    path: '',
    providers: [provideRooms()],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./room-list/room-list').then((file) => file.RoomList),
      },
      { path: 'new', loadComponent: loadForm },
      {
        path: ':id',
        loadComponent: () => import('./room-details/room-details').then((file) => file.RoomDetails),
      },
      { path: ':id/edit', loadComponent: loadForm },
    ],
  },
];
