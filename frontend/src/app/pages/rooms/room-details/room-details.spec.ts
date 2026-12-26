import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { RoomDetails as Details } from '@dormitory/shared';
import { TestPage } from '../../../../testing/page';
import { testDormManager, testRoom } from '../../../../testing/users';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import { initialRoomsState } from '../../../state/rooms/rooms.reducer';
import { RoomDetails } from './room-details';

const paramMap = convertToParamMap({ id: 'x' });
const open = (state: object) =>
  TestPage.open(
    RoomDetails,
    [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap } } }],
    testDormManager,
    { rooms: { ...initialRoomsState, ...state } },
  );

test('shows who lives in the room and who lived there before', async () => {
  const ana = { accountId: '1', firstName: 'Ana', lastName: 'Ilić', from: '2026-10-01T10:00:00Z' };
  const room: Details = {
    ...testRoom,
    occupants: [ana],
    history: [{ ...ana, accountId: '2', firstName: 'Iva', to: '2026-12-01T10:00:00Z' }],
  };
  const page = await open({ room });

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(RoomsActions.loadRoom({ id: 'x' }));
  expect(page.text).toContain('Room 204');
  expect(page.text).toContain('2/3 occupied');
  expect(page.text).toContain('since 1 October 2026');
  expect(page.text).toContain('1 October 2026 – 1 December 2026');
  expect(page.controls).toEqual(['All rooms', 'Edit', 'Ana Ilić', 'Iva Ilić']);
});

test('says when nobody lives or lived there', async () => {
  const page = await open({ room: { ...testRoom, occupants: [], history: [] } });

  expect(page.text).toContain('Nobody lives in this room.');
  expect(page.text).toContain('Nobody has moved out of this room yet.');
});

test('says when the room does not exist', async () => {
  const page = await open({ roomError: { key: 'errors.NOT_FOUND', params: {} } });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
});
