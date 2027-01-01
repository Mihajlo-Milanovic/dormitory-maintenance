import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import type { Estimate } from '@dormitory/shared';
import { provideTestTranslations } from '../../../../testing/translations';
import { LanguageService } from '../../../core/language.service';
import { EstimateDialog } from './estimate-dialog';

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

async function open(current: Estimate | null) {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = vi.fn();
  EstimateDialog.open(fixture.componentInstance.dialog, current).subscribe(answer);
  const dialog = await loader.getHarness(MatDialogHarness);
  const number = await dialog.getHarness(MatInputHarness.with({ selector: 'input' }));
  const comment = await dialog.getHarness(MatInputHarness.with({ selector: 'textarea' }));
  const unit = await dialog.getHarness(MatSelectHarness);
  const click = async (text: string) =>
    (await dialog.getHarness(MatButtonHarness.with({ text }))).click();
  return { answer, dialog, number, comment, unit, click };
}

test('the first estimate is in hours unless another unit is chosen', async () => {
  const { answer, dialog, number, comment, unit, click } = await open(null);
  expect(await number.getValue()).toBe('');
  expect(await unit.getValueText()).toBe('Hours');
  expect(await dialog.getText()).toContain('including the reporter, will see this text');

  await number.setValue('2');
  await unit.clickOptions({ text: 'Days' });
  await comment.setValue(' A part is missing ');
  await click('Save');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({
      value: 2,
      unit: 'days',
      comment: 'A part is missing',
    }),
  );
});

test('starts with the earlier estimate', async () => {
  const { answer, number, unit, click } = await open({ value: 45, unit: 'minutes' });
  expect(await number.getValue()).toBe('45');
  expect(await unit.getValueText()).toBe('Minutes');

  await click('Save');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({ value: 45, unit: 'minutes', comment: null }),
  );
});

test('a number that is not valid is refused', async () => {
  const { answer, dialog, number, click } = await open(null);
  await click('Save');
  expect(await dialog.getText()).toContain('This field is required.');

  await number.setValue('1000');
  await click('Save');
  expect(await dialog.getText()).toContain('This number is too small or too large.');
  expect(answer).not.toHaveBeenCalled();
});

test('gives nothing when it is dismissed', async () => {
  const { answer, click } = await open(null);
  await click('Cancel');

  await vi.waitFor(() => expect(answer).toHaveBeenCalledOnce());
  expect(answer.mock.calls[0]?.[0]).toBeFalsy();
});
