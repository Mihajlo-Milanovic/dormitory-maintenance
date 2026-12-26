import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { firstValueFrom } from 'rxjs';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { ConfirmDialog } from './confirm-dialog';

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

test.each([
  ['Deactivate', true],
  ['Cancel', false],
  [undefined, false], // closed with the Escape key
])('answers after "%s": %s', async (button, expected) => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = firstValueFrom(
    ConfirmDialog.open(fixture.componentInstance.dialog, {
      title: 'accounts.deactivateTitle',
      text: 'accounts.deactivateText',
      params: { name: 'Dragan' },
      confirm: 'accounts.deactivate',
    }),
  );
  const dialog = await loader.getHarness(MatDialogHarness);
  expect(await dialog.getTitleText()).toBe('Deactivate this account?');
  expect(await dialog.getContentText()).toContain('Dragan will be logged out');

  if (button) {
    await (await dialog.getHarness(MatButtonHarness.with({ text: button }))).click();
  } else {
    await dialog.close();
  }
  expect(await answer).toBe(expected);
});
