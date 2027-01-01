import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { Me, ReportDetails as Details } from '@dormitory/shared';
import { of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testMessage } from '../../../../testing/notifications';
import { testJob, testReportDetails, testSupplyRequest } from '../../../../testing/reports';
import { testJanitor, testManager, testUser } from '../../../../testing/users';
import type { CommentDialogData } from '../../../shared/comment-dialog/comment-dialog';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { ReportDetails } from './report-details';

const openDialog = vi.fn();

function open(report: Details | null, user: Me = testUser, state: object = {}) {
  openDialog.mockReset();
  return TestPage.open(
    ReportDetails,
    [
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ id: '20' }) } },
      },
      { provide: MatDialog, useValue: { open: openDialog } },
    ],
    user,
    { reports: { ...initialReportsState, report, ...state } },
  );
}

const answerDialog = (answer?: object) =>
  openDialog.mockReturnValue({ afterClosed: () => of(answer) });
const dialogData = () =>
  (openDialog.mock.lastCall?.[1] as { data: CommentDialogData<string> }).data;

const forSupervisor: Details = {
  ...testReportDetails,
  actions: ['change_severity', 'change_category', 'assign'],
};

test('loads and shows the report with its history', async () => {
  const page = await open(testReportDetails);

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(ReportsActions.loadReport({ id: '20' }));
  for (const text of ['Leaking tap', 'It drips all night.', 'Room 204', 'Plumbing', 'Medium']) {
    expect(page.text).toContain(text);
  }
  expect(page.text).toContain('Report created');
  expect(page.text).not.toContain('Janitor');
  expect(page.controls).toEqual(['My reports', 'Edit', 'Cancel the report']);
});

test('loads the report again when a notification arrives', async () => {
  const page = await open(testReportDetails);
  page.actions.next(NotificationsActions.received({ message: testMessage }));

  const load = ReportsActions.loadReport({ id: '20' });
  expect(page.dispatch.mock.calls).toEqual([[load], [load]]);
});

test('only the actions from the server are offered', async () => {
  const page = await open({ ...testReportDetails, actions: [] });

  expect(page.controls).toEqual(['My reports']);
});

test('the janitor and the estimate are shown when there are any', async () => {
  const page = await open({
    ...testReportDetails,
    janitor: { id: '5', firstName: 'Dragan', lastName: 'Domarić' },
    estimate: { value: 3, unit: 'hours' },
  });

  expect(page.text).toContain('Dragan Domarić');
  expect(page.text).toContain('3 hours');
});

test('is cancelled only after confirmation, with a comment', async () => {
  const page = await open(testReportDetails);
  answerDialog(undefined);
  await page.click('Cancel the report');
  expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

  answerDialog({ choice: '', comment: 'Works again' });
  await page.click('Cancel the report');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.cancel({ id: '20', comment: 'Works again' }),
  );
});

test.each([
  ['Accept', { status: 'waiting', actions: ['accept'] }, ReportsActions.accept],
  ['Start', { status: 'accepted', actions: ['start'] }, ReportsActions.start],
  ['Continue', { status: 'paused', actions: ['start'] }, ReportsActions.start],
  ['Finish', { status: 'in_progress', actions: ['finish'] }, ReportsActions.finish],
] as const)('a janitor can choose "%s" and add a comment', async (label, state, action) => {
  const page = await open({ ...testJob, ...state, actions: [...state.actions] }, testJanitor);
  answerDialog(undefined);
  await page.click(label);
  expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

  answerDialog({ choice: '', comment: 'Soon' });
  await page.click(label);
  expect(page.dispatch).toHaveBeenLastCalledWith(action({ id: '20', comment: 'Soon' }));
});

test('a janitor enters the estimated time', async () => {
  const page = await open(testJob, testJanitor);
  expect(page.controls).toEqual(['Current jobs', 'Finish', 'Enter the estimated time']);
  const estimate = { value: 2, unit: 'days', comment: null } as const;
  answerDialog(estimate);
  await page.click('Enter the estimated time');

  // The dialog starts with the earlier value.
  expect(openDialog.mock.lastCall?.[1]).toMatchObject({ data: { value: 3, unit: 'hours' } });
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.setEstimate({ id: '20', ...estimate }),
  );
});

test.each([
  ['Assign a janitor', forSupervisor],
  ['Give to another janitor', { ...testJob, actions: forSupervisor.actions }],
])('the supervisor can choose "%s"', async (label, report) => {
  const page = await open(report, testManager);
  expect(page.controls).toEqual(['All reports', label, 'Change severity', 'Change category']);
  answerDialog(undefined);
  await page.click(label);
  expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

  const answer = { janitorId: '6', currentJanitorId: report.janitor?.id ?? null, comment: null };
  answerDialog(answer);
  await page.click(label);
  expect(openDialog.mock.lastCall?.[1]).toMatchObject({ data: report });
  expect(page.dispatch).toHaveBeenLastCalledWith(ReportsActions.assign({ id: '20', ...answer }));
});

test('supplies are requested on another page, and shown here', async () => {
  const page = await open({
    ...testJob,
    actions: ['request_supplies'],
    supplyRequests: [testSupplyRequest],
  });

  expect(page.addresses).toContain('/reports/20/supplies');
  expect(page.text).toContain('Supplies');
  expect(page.text).toContain('Washer');
});

test('the supervisor changes the severity', async () => {
  const page = await open(forSupervisor, testManager);
  answerDialog({ choice: 'critical', comment: null });
  await page.click('Change severity');

  expect(dialogData().choice?.current).toBe('medium');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.changeSeverity({ id: '20', severity: 'critical', comment: null }),
  );
});

test('the supervisor changes the category', async () => {
  const page = await open(forSupervisor, testManager);
  answerDialog(undefined);
  await page.click('Change category');
  expect(page.dispatch).toHaveBeenCalledTimes(1);

  answerDialog({ choice: 'heating', comment: 'Radiator' });
  await page.click('Change category');
  expect(dialogData().choice?.current).toBe('plumbing');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.changeCategory({ id: '20', category: 'heating', comment: 'Radiator' }),
  );
});

test.each([
  [testUser, null, 'My reports'],
  [testJanitor, null, 'Current jobs'],
  [testJanitor, 'waiting', 'Waiting reports'],
  [testJanitor, 'earlier', 'Earlier jobs'],
  [testManager, null, 'All reports'],
  [testManager, 'own', 'My reports'],
])('leads back to the right list', async (user, view, label) => {
  const page = await open({ ...testReportDetails, actions: [] }, user, { view });

  expect(page.controls).toEqual([label]);
});

test('says when the report cannot be opened', async () => {
  const reportError = { key: 'errors.NOT_FOUND', params: {} };
  const page = await open(null, testUser, { reportError });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
  expect(page.controls).toEqual(['My reports']);
});
