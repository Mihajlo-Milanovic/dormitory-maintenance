import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { CommentDialog, type CommentDialogData } from './comment-dialog';

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

const cancelling = { title: 'reports.cancelTitle', confirm: 'reports.actions.cancel' };
const changing = {
  title: 'reports.actions.change_severity',
  confirm: 'reports.save',
  choice: {
    label: 'reports.severity',
    options: [
      { value: 'low', label: 'reports.severities.low' },
      { value: 'high', label: 'reports.severities.high' },
    ],
    current: 'low',
  },
};

async function open(data: CommentDialogData<string>) {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = vi.fn();
  CommentDialog.open(fixture.componentInstance.dialog, data).subscribe(answer);
  const dialog = await loader.getHarness(MatDialogHarness);
  const click = async (text: string) =>
    (await dialog.getHarness(MatButtonHarness.with({ text }))).click();
  const write = async (text: string) => (await dialog.getHarness(MatInputHarness)).setValue(text);
  return { answer, dialog, click, write };
}

test('the comment is optional and says who will see it', async () => {
  const { answer, dialog, click, write } = await open(cancelling);
  expect(await dialog.getTitleText()).toBe('Cancel this report?');
  expect(await dialog.getText()).toContain('including the reporter, will see this text');

  await write('   ');
  await click('Cancel the report');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({ choice: '', comment: null }),
  );
});

test('a comment that is too long is refused', async () => {
  const { answer, dialog, click, write } = await open(cancelling);
  await write('a'.repeat(501));
  await click('Cancel the report');
  expect(await dialog.getText()).toContain('This text is too long.');
  expect(answer).not.toHaveBeenCalled();

  await write(' Works again ');
  await click('Cancel the report');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({ choice: '', comment: 'Works again' }),
  );
});

test('a comment can be required', async () => {
  const { answer, dialog, click } = await open({ ...cancelling, commentRequired: true });
  await click('Cancel the report');

  expect(await dialog.getText()).toContain('This field is required.');
  expect(answer).not.toHaveBeenCalled();
});

test('something new must be chosen', async () => {
  const { answer, dialog, click } = await open(changing);
  await click('Save');
  expect(await dialog.getText()).toContain('This field is required.');

  const select = await dialog.getHarness(MatSelectHarness);
  await select.open();
  const options = await select.getOptions();
  expect(await Promise.all(options.map((option) => option.isDisabled()))).toEqual([true, false]);
  await options[1]?.click();
  await click('Save');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({ choice: 'high', comment: null }),
  );
});

test('gives nothing when it is dismissed', async () => {
  const { answer, click } = await open({ ...cancelling, dismiss: 'reports.keep' });
  await click('Keep the report');

  await vi.waitFor(() => expect(answer).toHaveBeenCalledOnce());
  expect(answer.mock.calls[0]?.[0]).toBeFalsy();
});
