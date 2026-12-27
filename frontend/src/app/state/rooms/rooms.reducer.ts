import type { Room, RoomDetails } from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { RoomsActions } from './rooms.actions';

export interface RoomsState {
  list: Room[] | null;
  listLoading: boolean;
  listError: ErrorText | null;
  /** The room that is open in the details or in the form. */
  room: RoomDetails | null;
  roomLoading: boolean;
  roomError: ErrorText | null;
}

export const initialRoomsState: RoomsState = {
  list: null,
  listLoading: false,
  listError: null,
  room: null,
  roomLoading: false,
  roomError: null,
};

export const roomsReducer = createReducer<RoomsState>(
  initialRoomsState,
  // The earlier list stays visible until the new one arrives.
  on(RoomsActions.loadList, (state) => ({ ...state, listLoading: true, listError: null })),
  on(RoomsActions.listLoaded, (state, { rooms }) => ({
    ...state,
    list: rooms,
    listLoading: false,
  })),
  on(RoomsActions.loadListFailed, (state, { error }) => ({
    ...state,
    list: null,
    listLoading: false,
    listError: error,
  })),

  on(RoomsActions.loadRoom, (state, { id }) => ({
    ...state,
    room: state.room?.id === id ? state.room : null,
    roomLoading: true,
    roomError: null,
  })),
  on(RoomsActions.roomLoaded, (state, { room }) => ({ ...state, room, roomLoading: false })),
  on(RoomsActions.loadRoomFailed, (state, { error }) => ({
    ...state,
    room: null,
    roomLoading: false,
    roomError: error,
  })),
  // The answer has no occupants, so the ones already loaded are kept.
  on(RoomsActions.saved, (state, { room }) => ({
    ...state,
    room: state.room?.id === room.id ? { ...state.room, ...room } : state.room,
  })),
);
