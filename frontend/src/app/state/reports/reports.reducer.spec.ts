import { testAvailableJanitor, testReport, testReportDetails } from '../../../testing/reports';
import { ReportsActions } from './reports.actions';
import { initialReportsState as start, reportsReducer } from './reports.reducer';

const error = { key: 'errors.OFFLINE', params: {} };
const list = { items: [testReport], total: 1 };
const query = { view: 'own', page: 1, pageSize: 25 } as const;

test('the earlier list stays while loading, but not one of another view', () => {
  const loaded = reportsReducer(
    reportsReducer(start, ReportsActions.loadList({ query })),
    ReportsActions.listLoaded({ list }),
  );
  expect(loaded).toMatchObject({ view: 'own', list, listLoading: false });

  const next = reportsReducer(loaded, ReportsActions.loadList({ query: { ...query, page: 2 } }));
  expect(next).toMatchObject({ list, listLoading: true });

  const all = reportsReducer(loaded, ReportsActions.loadList({ query: { ...query, view: 'all' } }));
  expect(all).toMatchObject({ view: 'all', list: null, listLoading: true });
  expect(reportsReducer(all, ReportsActions.loadListFailed({ error }))).toMatchObject({
    list: null,
    listLoading: false,
    listError: error,
  });
});

test('another report is never shown while one is loading', () => {
  const report = testReportDetails;
  const before = reportsReducer(start, ReportsActions.reportLoaded({ report }));

  const same = reportsReducer(before, ReportsActions.loadReport({ id: report.id }));
  expect(same).toMatchObject({ report, reportLoading: true });

  const other = reportsReducer(before, ReportsActions.loadReport({ id: 'other' }));
  expect(other).toMatchObject({ report: null, reportLoading: true });
  expect(reportsReducer(other, ReportsActions.loadReportFailed({ error }))).toMatchObject({
    report: null,
    reportLoading: false,
    reportError: error,
  });
});

test('a change replaces the open report, but not another one', () => {
  const report = { ...testReportDetails, status: 'cancelled' as const };
  const open = reportsReducer(start, ReportsActions.saved({ report: testReportDetails }));
  const waiting = reportsReducer(open, ReportsActions.cancel({ id: report.id, comment: null }));
  expect(waiting.changing).toBe(true);

  const changed = ReportsActions.changed({ report });
  expect(reportsReducer(waiting, changed)).toMatchObject({ report, changing: false });
  const other = { ...waiting, report: { ...testReportDetails, id: 'other' } };
  expect(reportsReducer(other, changed).report?.id).toBe('other');

  const failed = ReportsActions.changeFailed({ id: report.id, error, outdated: false });
  expect(reportsReducer(waiting, failed)).toEqual(open);
  expect(reportsReducer(waiting, ReportsActions.jobTaken({ error }))).toEqual(open);
});

test('an earlier list of janitors is never shown', () => {
  const janitors = [testAvailableJanitor];
  const loaded = reportsReducer(start, ReportsActions.janitorsLoaded({ janitors }));
  expect(loaded.janitors).toEqual(janitors);

  const again = reportsReducer(loaded, ReportsActions.loadJanitors({ id: '20' }));
  expect(again).toMatchObject({ janitors: null, janitorsError: null });
  const failure = { id: '20', error, outdated: false };
  const failed = reportsReducer(again, ReportsActions.loadJanitorsFailed(failure));
  expect(failed).toMatchObject({ janitors: null, janitorsError: error });
});
