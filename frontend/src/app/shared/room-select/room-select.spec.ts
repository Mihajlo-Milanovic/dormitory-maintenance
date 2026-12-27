import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { MockStore } from '@ngrx/store/testing';
import { TestPage } from '../../../testing/page';
import { testDormManager, testRoom } from '../../../testing/users';
import { RoomsActions } from '../../state/rooms/rooms.actions';
import { initialRoomsState } from '../../state/rooms/rooms.reducer';
import { RoomSelect } from './room-select';

const list = [
  testRoom,
  { ...testRoom, id: 'full', number: '205', occupied: 3 },
  { ...testRoom, id: 'small', number: '310A', capacity: 1, occupied: 0 },
];
const state = (change: object = { list }) => ({ rooms: { ...initialRoomsState, ...change } });

async function open(initial = state()) {
  const page = await TestPage.open(RoomSelect, [], testDormManager, initial);
  const field = await page.loader.getHarness(MatAutocompleteHarness);
  const options = async () => {
    await field.focus();
    return Promise.all((await field.getOptions()).map((option) => option.getText()));
  };
  return { page, field, options };
}

test('offers only free rooms, found by number', async () => {
  const { page, field, options } = await open();
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(RoomsActions.loadList());
  expect(await options()).toEqual(['204 · 2/3 occupied', '310A · 0/1 occupied']);

  await field.enterText('10a');
  expect(await options()).toEqual(['310A · 0/1 occupied']);
  await field.selectOption({ text: /310A/ });
  expect(await field.getValue()).toBe('310A');
  expect(page.component.value()).toBe('small');
});

test('a typed number counts as chosen, and any other text does not', async () => {
  const { page, field } = await open();
  await field.enterText(' 310a');
  expect(page.component.value()).toBe('small');
  expect(await field.isOpen()).toBe(false); // it would cover the buttons below

  await field.enterText('x');
  expect(page.component.value()).toBe('');

  await field.clear();
  await field.enterText('205'); // full
  expect(page.component.value()).toBe('');
});

test('a number typed before the list arrives is chosen afterwards', async () => {
  const { page, field } = await open(state({ list: null }));
  await field.enterText('204');
  expect(page.component.value()).toBe('');

  page.inject(MockStore).setState({ session: {}, ...state() });
  await page.settle();
  expect(page.component.value()).toBe(testRoom.id);
});

test('does not offer the room where the student already lives', async () => {
  const { page, options } = await open();
  page.setInput('currentRoomId', testRoom.id);
  await page.settle();

  expect(await options()).toEqual(['310A · 0/1 occupied']);
});

test('explains what is wrong', async () => {
  const { page, field } = await open();
  page.setInput('invalid', true);
  page.setInput('touched', true);
  await page.settle();
  expect(page.fieldErrors).toEqual(['This field is required.']);

  await field.enterText('999');
  expect(page.fieldErrors).toEqual(['There is no room with this number and a free bed.']);
});

test('says when the rooms could not be loaded', async () => {
  const { page } = await open(state({ listError: { key: 'errors.OFFLINE', params: {} } }));

  expect(page.text).toContain('The server cannot be reached.');
});
