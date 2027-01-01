import { MatInputHarness } from '@angular/material/input/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import type { ReportDetails } from '@dormitory/shared';
import { TestPage } from '../../../../testing/page';
import { testJob } from '../../../../testing/reports';
import { testJanitor } from '../../../../testing/users';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { SupplyForm } from './supply-form';

const navigate = vi.spyOn(Router.prototype, 'navigate').mockResolvedValue(true);
beforeEach(() => navigate.mockClear());
const waiting: ReportDetails = { ...testJob, actions: ['finish', 'request_supplies'] };

async function open(report: ReportDetails = waiting) {
  const paramMap = convertToParamMap({ id: '20' });
  const page = await TestPage.open(
    SupplyForm,
    [{ provide: ActivatedRoute, useValue: { snapshot: { paramMap } } }],
    testJanitor,
    { reports: { ...initialReportsState, report } },
  );
  const fill = async (label: string | RegExp, value: string, index = 0) =>
    (await page.loader.getAllHarnesses(MatInputHarness.with({ label })))[index]?.setValue(value);
  return { page, fill };
}

test('requests several items', async () => {
  const { page, fill } = await open();
  await page.click('Send');
  expect(page.fieldErrors).toEqual(Array(2).fill('This field is required.'));

  await fill('Name', 'Washer');
  await fill('Quantity', '2');
  await page.click('Add an item');
  await fill('Name', 'Pipe', 1);
  await fill('Quantity', '1.5', 1);
  await fill(/Unit/, 'm', 1);
  await page.click('Send');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.requestSupplies({
      id: '20',
      data: {
        items: [
          { name: 'Washer', quantity: 2, unit: null },
          { name: 'Pipe', quantity: 1.5, unit: 'm' },
        ],
        note: null,
      },
    }),
  );
});

test('an item can be removed, but not the last one', async () => {
  const { page, fill } = await open();
  expect(page.controls).not.toContain('Remove');

  await fill('Name', 'Wrong');
  await page.click('Add an item');
  await fill('Name', 'Right', 1);
  await page.click('Remove'); // the first one
  const names = await page.loader.getAllHarnesses(MatInputHarness.with({ label: 'Name' }));
  expect(await Promise.all(names.map((name) => name.getValue()))).toEqual(['Right']);
  expect(page.controls).not.toContain('Remove');
});

test('at most 20 items can be added', async () => {
  const { page } = await open();
  for (let count = 1; count < 20; count++) {
    await page.click('Add an item');
  }

  expect(page.count('fieldset')).toBe(20);
  expect(page.controls).not.toContain('Add an item');
});

test('an error from the server appears next to its field', async () => {
  const { page, fill } = await open();
  await fill('Name', 'Washer');
  await fill('Quantity', '2');
  await page.click('Send');

  const text = { key: 'errors.VALIDATION_FAILED', params: {} };
  const fields = [{ field: 'items.0.name', code: 'TOO_LONG' as const }];
  page.actions.next(ReportsActions.saveFailed({ error: { text, fields } }));
  await page.settle();
  expect(page.fieldErrors).toEqual(['This text is too long.']);
});

test('opens the details when nothing can be requested', async () => {
  const { page } = await open({ ...testJob, actions: ['start'] });

  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/reports', '20'], { replaceUrl: true });
  expect(page.count('form')).toBe(0);
});
