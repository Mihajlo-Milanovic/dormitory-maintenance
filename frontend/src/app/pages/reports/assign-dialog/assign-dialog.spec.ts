import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { testAvailableJanitor, testJob, testReportDetails } from '../../../../testing/reports';
import { provideTestTranslations } from '../../../../testing/translations';
import { LanguageService } from '../../../core/language.service';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { AssignDialog } from './assign-dialog';

const busy = {
  ...testAvailableJanitor,
  id: '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d40',
  firstName: 'Dragan',
  lastName: 'Domarić',
  unfinishedJobs: 2,
  hasActiveJob: true,
};

@Component({ selector: 'app-test-host', template: '' })
class Host {
  readonly dialog = inject(MatDialog);
}

async function open(state: object, report = testReportDetails) {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideMockStore({ initialState: { reports: { ...initialReportsState, ...state } } }),
    ],
  });
  await TestBed.inject(LanguageService).use('en');
  const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
  const fixture = TestBed.createComponent(Host);
  const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);

  const answer = vi.fn();
  AssignDialog.open(fixture.componentInstance.dialog, report).subscribe(answer);
  const dialog = await loader.getHarness(MatDialogHarness);
  const buttons = async () =>
    Promise.all((await dialog.getAllHarnesses(MatButtonHarness)).map((button) => button.getText()));
  const click = async (text: string) =>
    (await dialog.getHarness(MatButtonHarness.with({ text }))).click();
  return { answer, dialog, dispatch, buttons, click };
}

test('shows how busy everyone is and warns before pausing a job', async () => {
  const { answer, dialog, dispatch, click } = await open({
    janitors: [testAvailableJanitor, busy],
  });
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(ReportsActions.loadJanitors({ id: '20' }));
  const select = await dialog.getHarness(MatSelectHarness);
  await select.open();
  const options = await Promise.all((await select.getOptions()).map((option) => option.getText()));
  expect(options).toEqual([
    'Mira Mirić (no unfinished jobs)',
    'Dragan Domarić (2 unfinished jobs)',
  ]);

  await select.clickOptions({ text: /Mira/ });
  expect(await dialog.getText()).not.toContain('paused');
  await select.clickOptions({ text: /Dragan/ });
  expect(await select.getValueText()).toBe('Dragan Domarić');
  expect(await dialog.getText()).toContain(
    'Dragan Domarić is working on another repair. It will be paused.',
  );

  await (await dialog.getHarness(MatInputHarness)).setValue(' Flood ');
  await click('Save');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({
      janitorId: busy.id,
      currentJanitorId: null,
      comment: 'Flood',
    }),
  );
});

test('says who had the job, and somebody must be chosen', async () => {
  const { answer, dialog, click } = await open({ janitors: [testAvailableJanitor] }, testJob);
  expect(await dialog.getTitleText()).toBe('Give to another janitor');
  await click('Save');
  expect(await dialog.getText()).toContain('This field is required.');
  expect(answer).not.toHaveBeenCalled();

  await (await dialog.getHarness(MatSelectHarness)).clickOptions({ text: /Mira/ });
  await click('Save');
  await vi.waitFor(() =>
    expect(answer).toHaveBeenCalledExactlyOnceWith({
      janitorId: testAvailableJanitor.id,
      currentJanitorId: '5',
      comment: null,
    }),
  );
});

test.each([
  ['nobody else can do it', { janitors: [] }, 'There is no other janitor for this kind of repair.'],
  [
    'the list cannot be loaded',
    { janitorsError: { key: 'errors.REPORT_CHANGED', params: {} } },
    'The report has changed in the meantime',
  ],
])('there is nothing to save when %s', async (_, state, text) => {
  const { dialog, buttons } = await open(state);

  expect(await dialog.getText()).toContain(text);
  expect(await buttons()).toEqual(['Cancel']);
});
