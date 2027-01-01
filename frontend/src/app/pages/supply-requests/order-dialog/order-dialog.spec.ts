import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideTestTranslations } from '../../../../testing/translations';
import { LanguageService } from '../../../core/language.service';
import { OrderDialog } from './order-dialog';

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

async function open(current: string | null) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 5, 0, 30) });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = vi.fn();
  OrderDialog.open(fixture.componentInstance.dialog, current).subscribe(answer);
  const dialog = await loader.getHarness(MatDialogHarness);
  const day = await dialog.getHarness(MatInputHarness);
  const click = async (text: string) =>
    (await dialog.getHarness(MatButtonHarness.with({ text }))).click();
  return { answer, dialog, day, click };
}

test('a day is needed, and the calendar starts with today', async () => {
  const { answer, dialog, day, click } = await open(null);
  expect(await (await day.host()).getAttribute('min')).toBe('2027-01-05');
  await click('Order');
  expect(await dialog.getText()).toContain('This field is required.');
  expect(answer).not.toHaveBeenCalled();

  await day.setValue('2027-02-01');
  await click('Order');
  await vi.waitFor(() => expect(answer).toHaveBeenCalledExactlyOnceWith('2027-02-01'));
});

test('starts with the earlier day, also when it has passed', async () => {
  const { answer, day, click } = await open('2027-01-02');
  expect(await day.getValue()).toBe('2027-01-02');

  await click('Save');
  await vi.waitFor(() => expect(answer).toHaveBeenCalledExactlyOnceWith('2027-01-02'));
});
