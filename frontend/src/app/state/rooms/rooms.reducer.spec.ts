import type { RoomDetails } from '@dormitory/shared';
import { testRoom } from '../../../testing/users';
import { RoomsActions } from './rooms.actions';
import { initialRoomsState as start, roomsReducer } from './rooms.reducer';
import { selectFreeRooms } from './rooms.selectors';

const details: RoomDetails = {
  ...testRoom,
  occupants: [{ accountId: '11', firstName: 'Ana', lastName: 'Ilić', from: '2026-12-26' }],
  history: [],
};
const error = { key: 'errors.NOT_FOUND', params: {} };

test('the earlier list stays visible while the next one is loading', () => {
  const before = roomsReducer(start, RoomsActions.listLoaded({ rooms: [testRoom] }));
  const loading = roomsReducer(before, RoomsActions.loadList());
  expect(loading).toMatchObject({ list: [testRoom], listLoading: true });

  expect(roomsReducer(loading, RoomsActions.loadListFailed({ error }))).toMatchObject({
    list: null,
    listLoading: false,
    listError: error,
  });
});

test('another room is never shown while one is loading', () => {
  const before = roomsReducer(start, RoomsActions.roomLoaded({ room: details }));
  expect(roomsReducer(before, RoomsActions.loadRoom({ id: details.id })).room).toEqual(details);

  const other = roomsReducer(before, RoomsActions.loadRoom({ id: 'other' }));
  expect(other).toMatchObject({ room: null, roomLoading: true });
  expect(roomsReducer(other, RoomsActions.loadRoomFailed({ error }))).toMatchObject({
    roomLoading: false,
    roomError: error,
  });
});

test('a saved room keeps its occupants', () => {
  const before = roomsReducer(start, RoomsActions.roomLoaded({ room: details }));
  const room = { ...testRoom, capacity: 4 };

  expect(roomsReducer(before, RoomsActions.saved({ room })).room).toEqual({
    ...details,
    capacity: 4,
  });
  expect(roomsReducer(start, RoomsActions.saved({ room })).room).toBeNull();
});

test('only active rooms with a free bed are free', () => {
  const list = [
    testRoom,
    { ...testRoom, id: 'full', occupied: 3 },
    { ...testRoom, id: 'inactive', active: false, occupied: 0 },
  ];

  expect(selectFreeRooms({ rooms: { ...start, list } })).toEqual([testRoom]);
  expect(selectFreeRooms({ rooms: start })).toEqual([]);
});
