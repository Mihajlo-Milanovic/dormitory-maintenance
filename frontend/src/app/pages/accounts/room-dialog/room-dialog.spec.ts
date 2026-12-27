import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { provideTestTranslations } from '../../../../testing/translations';
import { testRoom } from '../../../../testing/users';
import { LanguageService } from '../../../core/language.service';
import { initialRoomsState } from '../../../state/rooms/rooms.reducer';
import { RoomDialog } from './room-dialog';

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

async function open() {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideMockStore({ initialState: { rooms: { ...initialRoomsState, list: [testRoom] } } }),
    ],
  });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = vi.fn();
  RoomDialog.open(fixture.componentInstance.dialog, {
    title: 'accounts.moveTitle',
    confirm: 'accounts.move',
  }).subscribe(answer);
  const dialog = await loader.getHarness(MatDialogHarness);
  const click = async (text: string) =>
    (await dialog.getHarness(MatButtonHarness.with({ text }))).click();
  return { answer, dialog, click };
}

test('gives the chosen room, but only a valid one', async () => {
  const { answer, dialog, click } = await open();
  expect(await dialog.getTitleText()).toBe('Move to another room');
  await click('Move');
  expect(await dialog.getText()).toContain('This field is required.');
  expect(answer).not.toHaveBeenCalled();

  await (await dialog.getHarness(MatAutocompleteHarness)).enterText('204');
  await click('Move');
  await vi.waitFor(() => expect(answer).toHaveBeenCalledExactlyOnceWith(testRoom.id));
});

test('gives nothing when cancelled', async () => {
  const { answer, click } = await open();
  await click('Cancel');

  await vi.waitFor(() => expect(answer).toHaveBeenCalledOnce());
  expect(answer.mock.calls[0]?.[0]).toBeFalsy();
});
