import type { CreateRoom, Room, RoomDetails, UpdateRoom } from '@dormitory/shared';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { ErrorText, ServerError } from '../../core/api-error';

export const RoomsActions = createActionGroup({
  source: 'Rooms',
  events: {
    'Load List': emptyProps(),
    'List Loaded': props<{ rooms: Room[] }>(),
    'Load List Failed': props<{ error: ErrorText }>(),

    'Load Room': props<{ id: string }>(),
    'Room Loaded': props<{ room: RoomDetails }>(),
    'Load Room Failed': props<{ error: ErrorText }>(),

    /** Sent by the form. `Saved` opens the details, and the form shows the errors. */
    Create: props<{ data: CreateRoom }>(),
    Update: props<{ id: string; data: UpdateRoom }>(),
    Saved: props<{ room: Room }>(),
    'Save Failed': props<{ error: ServerError }>(),
  },
});
