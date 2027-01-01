import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import type { ReportDetails } from '@dormitory/shared';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { Subject } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testMessage } from '../../../../testing/notifications';
import { testReportDetails } from '../../../../testing/reports';
import { testUser } from '../../../../testing/users';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { ReportForm } from './report-form';

const navigate = vi.spyOn(Router.prototype, 'navigate').mockResolvedValue(true);
beforeEach(() => navigate.mockClear());

async function open(report?: ReportDetails, state: object = {}) {
  const actions = new Subject<Action>();
  const paramMap = convertToParamMap(report ? { id: report.id } : {});
  const page = await TestPage.open(
    ReportForm,
    [
      { provide: Actions, useValue: new Actions(actions) },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap } } },
    ],
    testUser,
    { reports: { ...initialReportsState, report: report ?? null, ...state } },
  );
  const fill = async (label: string, value: string) =>
    (await page.loader.getHarness(MatInputHarness.with({ label }))).setValue(value);
  const choose = async (label: string, text: string) =>
    (await page.loader.getHarness(MatSelectHarness.with({ label }))).clickOptions({ text });
  return { page, actions, fill, choose };
}

test('creates a report', async () => {
  const { page, fill, choose } = await open();
  await page.click('Send');
  expect(page.fieldErrors).toEqual(Array(5).fill('This field is required.'));

  await fill('Short title', 'Leaking tap');
  await choose('Category', 'Plumbing');
  await choose('Severity', 'High');
  await fill('Location', 'Room 204');
  await fill('Description', 'It drips.');
  await page.click('Send');
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.create({
      data: {
        title: 'Leaking tap',
        category: 'plumbing',
        severity: 'high',
        location: 'Room 204',
        description: 'It drips.',
      },
    }),
  );
});

test('the text stays in the form when there are too many reports', async () => {
  const { page, actions, fill, choose } = await open();
  for (const label of ['Short title', 'Location', 'Description']) {
    await fill(label, 'Text');
  }
  await choose('Category', 'Other');
  await choose('Severity', 'Low');
  await page.click('Send');

  const text = { key: 'errors.TOO_MANY_REPORTS', params: {} };
  actions.next(ReportsActions.saveFailed({ error: { text, fields: [] } }));
  await page.settle();
  expect(page.text).toContain('You have sent too many reports in the last 24 hours.');
  const title = await page.loader.getHarness(MatInputHarness.with({ label: 'Short title' }));
  expect(await title.getValue()).toBe('Text');
});

test('sends only what the reporter changed', async () => {
  const { page, fill } = await open(testReportDetails);
  await fill('Short title', 'Broken tap');
  await page.click('Save');

  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.update({ id: '20', data: { title: 'Broken tap' } }),
  );
  expect(navigate).not.toHaveBeenCalled();
});

test('opens the details when the report cannot be edited any more', async () => {
  const { page } = await open({ ...testReportDetails, status: 'cancelled', actions: [] });

  expect(page.controls).toEqual([]);
  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/reports', '20'], { replaceUrl: true });
});

test('nothing can be edited until the report is loaded', async () => {
  const { page } = await open(testReportDetails, { reportLoading: true });

  expect(page.controls).toEqual([]);
  expect(navigate).not.toHaveBeenCalled();
});

test('says when the report does not exist', async () => {
  const reportError = { key: 'errors.NOT_FOUND', params: {} };
  const { page } = await open(testReportDetails, { report: null, reportError });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
});

test('a notification does not load the report again, so nothing typed is lost', async () => {
  const { page, actions, fill } = await open(testReportDetails);
  await fill('Short title', 'Broken tap');
  page.dispatch.mockClear();
  actions.next(NotificationsActions.received({ message: testMessage }));
  actions.next(NotificationsActions.reconnected());

  expect(page.dispatch).not.toHaveBeenCalled();
});
