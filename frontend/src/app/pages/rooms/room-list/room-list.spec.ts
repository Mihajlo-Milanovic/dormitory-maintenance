import { BreakpointObserver } from '@angular/cdk/layout';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testDormManager, testRoom } from '../../../../testing/users';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import { initialRoomsState } from '../../../state/rooms/rooms.reducer';
import { RoomList } from './room-list';

const list = [
  testRoom,
  { ...testRoom, id: 'full', number: '205', occupied: 3 },
  { ...testRoom, id: 'small', number: '310', capacity: 1, occupied: 0, active: false },
];

async function open(queryParams: object = {}, state: object = { list }, narrow = false) {
  const page = await TestPage.open(
    RoomList,
    [
      { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: narrow }) } },
    ],
    testDormManager,
    { rooms: { ...initialRoomsState, ...state } },
  );
  const navigate = vi.spyOn(page.inject(Router), 'navigate').mockResolvedValue(true);
  return { page, navigate };
}

test.each([false, true])('shows how full the rooms are, on a phone: %s', async (narrow) => {
  const { page } = await open({}, { list }, narrow);

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(RoomsActions.loadList());
  expect(page.controls).toEqual(['New room', '204', '205', '310']);
  expect(page.text).toContain('2/3 occupied');
  expect(page.text).toContain('Not in use');
  expect(page.count('table')).toBe(narrow ? 0 : 1);
});

test.each([
  [{ capacity: '3' }, ['204', '205']],
  [{ free: 'true' }, ['204', '310']],
  [{ status: 'active' }, ['204', '205']],
  [{ status: 'inactive', capacity: '1' }, ['310']],
  [{ capacity: '9' }, []],
])('%j shows %j', async (filters, numbers) => {
  const { page } = await open(filters);

  expect(page.controls).toEqual(['New room', ...numbers]);
  expect(page.text.includes('No rooms were found.')).toBe(numbers.length === 0);
});

test('keeps the filters in the address', async () => {
  const { page, navigate } = await open();
  const select = (label: string) => page.loader.getHarness(MatSelectHarness.with({ label }));
  const address = (queryParams: object) => [
    [],
    { queryParams, queryParamsHandling: 'merge', replaceUrl: true },
  ];

  await (await select('Number of beds')).clickOptions({ text: '1 bed' });
  expect(navigate.mock.lastCall).toEqual(address({ capacity: '1' }));
  await (await select('Status')).clickOptions({ text: 'In use' });
  expect(navigate.mock.lastCall).toEqual(address({ status: 'active' }));
  await (await page.loader.getHarness(MatCheckboxHarness)).check();
  expect(navigate.mock.lastCall).toEqual(address({ free: 'true' }));
});

test('says when the rooms could not be loaded', async () => {
  const { page } = await open({}, { listError: { key: 'errors.OFFLINE', params: {} } });

  expect(page.text).toContain('The server cannot be reached.');
});
