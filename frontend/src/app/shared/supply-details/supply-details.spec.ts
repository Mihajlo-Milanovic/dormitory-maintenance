import type { SupplyRequest } from '@dormitory/shared';
import { TestPage } from '../../../testing/page';
import { testSupplyRequest } from '../../../testing/reports';
import { SupplyDetails } from './supply-details';

const textOf = async (change: Partial<SupplyRequest>) => {
  const request = { ...testSupplyRequest, ...change };
  const page = await TestPage.open(SupplyDetails, [], null, {}, { request });
  return page.text.replace(/\s+/g, ' ');
};

test('shows the items, the note and who asked', async () => {
  const text = await textOf({});

  for (const part of ['Requested', 'Pipe: 1.5 m', 'Washer: 2', 'Note: The blue one', 'Dragan']) {
    expect(text).toContain(part);
  }
  expect(text).not.toContain('Expected');
});

test('the expected day is shown only while the supplies are on their way', async () => {
  expect(await textOf({ status: 'ordered', expectedAt: '2027-02-01' })).toContain(
    'Expected on 1 Feb 2027',
  );
});

test('a delivered request no longer has an expected day', async () => {
  const text = await textOf({ status: 'delivered', expectedAt: '2027-02-01' });

  expect(text).toContain('Delivered');
  expect(text).not.toContain('Expected');
});

test('a rejected request has a reason', async () => {
  expect(await textOf({ status: 'rejected', rejectionReason: 'Too expensive' })).toContain(
    'Reason: Too expensive',
  );
});

test('a request rejected by cancelling the report says so', async () => {
  expect(await textOf({ status: 'rejected' })).toContain('The report was cancelled.');
});
