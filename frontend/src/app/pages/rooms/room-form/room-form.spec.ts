import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { RoomDetails } from '@dormitory/shared';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { Subject } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testDormManager, testRoom } from '../../../../testing/users';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import { initialRoomsState } from '../../../state/rooms/rooms.reducer';
import { RoomForm } from './room-form';

const details: RoomDetails = { ...testRoom, occupants: [], history: [] };

async function open(room?: RoomDetails, state: object = {}) {
  const actions = new Subject<Action>();
  const paramMap = convertToParamMap(room ? { id: room.id } : {});
  const page = await TestPage.open(
    RoomForm,
    [
      { provide: Actions, useValue: new Actions(actions) },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap } } },
    ],
    testDormManager,
    { rooms: { ...initialRoomsState, room: room ?? null, ...state } },
  );
  const fill = async (label: string, value: string) =>
    (await page.loader.getHarness(MatInputHarness.with({ label }))).setValue(value);
  return { page, actions, fill };
}

test('creates a room', async () => {
  const { page, fill } = await open();
  await page.click('Create room');
  expect(page.fieldErrors).toEqual(Array(3).fill('This field is required.'));

  await fill('Room number', '204');
  await fill('Floor', '-1');
  await fill('Number of beds', '30');
  await page.click('Create room');
  expect(page.fieldErrors).toEqual(['This number is too small or too large.']);

  await fill('Number of beds', '3');
  await page.click('Create room');
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    RoomsActions.create({ data: { number: '204', floor: -1, capacity: 3 } }),
  );
});

test('changes a room and shows why it was refused', async () => {
  const { page, actions } = await open(details);
  await (await page.loader.getHarness(MatCheckboxHarness)).uncheck();
  await page.click('Save');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    RoomsActions.update({
      id: testRoom.id,
      data: { number: '204', floor: 2, capacity: 3, active: false },
    }),
  );

  const text = { key: 'errors.ROOM_OCCUPIED', params: {} };
  actions.next(RoomsActions.saveFailed({ error: { text, fields: [] } }));
  await page.settle();
  expect(page.text).toContain('Students still live in this room.');
});

test('nothing can be edited until the room is loaded', async () => {
  const { page } = await open(details, { roomLoading: true });

  expect(page.controls).toEqual([]);
});

test('says when the room does not exist', async () => {
  const roomError = { key: 'errors.NOT_FOUND', params: {} };
  const { page } = await open(details, { room: null, roomError });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
});
