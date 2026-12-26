import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { RoomsState } from './rooms.reducer';

export const ROOMS_FEATURE = 'rooms';

const selectRooms = createFeatureSelector<RoomsState>(ROOMS_FEATURE);

export const selectRoomList = createSelector(selectRooms, ({ list }) => list);
export const selectRoomListLoading = createSelector(selectRooms, ({ listLoading }) => listLoading);
export const selectRoomListError = createSelector(selectRooms, ({ listError }) => listError);

export const selectRoom = createSelector(selectRooms, ({ room }) => room);
export const selectRoomLoading = createSelector(selectRooms, ({ roomLoading }) => roomLoading);
export const selectRoomError = createSelector(selectRooms, ({ roomError }) => roomError);

/** Rooms where someone can move in. */
export const selectFreeRooms = createSelector(selectRoomList, (rooms) =>
  (rooms ?? []).filter(({ active, occupied, capacity }) => active && occupied < capacity),
);
