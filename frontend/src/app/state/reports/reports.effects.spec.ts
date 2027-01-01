import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { Subject, type Observable } from 'rxjs';
import { testAvailableJanitor, testReport, testReportDetails } from '../../../testing/reports';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { ReportsActions } from './reports.actions';
import * as effects from './reports.effects';

const open = vi.fn();
const navigate = vi.fn();
const report = testReportDetails;

let http: HttpTestingController;
let actions: Subject<Action>;

beforeEach(async () => {
  vi.clearAllMocks();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideTestTranslations(),
      { provide: MatSnackBar, useValue: { open } },
      { provide: Router, useValue: { navigate } },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  actions = new Subject();
  await TestBed.inject(LanguageService).use('en');
});

/** Starts an effect and collects what it sends. */
function run(effect: (actions: Actions) => Observable<unknown>): unknown[] {
  const sent: unknown[] = [];
  TestBed.runInInjectionContext(() => effect(new Actions(actions))).subscribe((action) =>
    sent.push(action),
  );
  return sent;
}

const refusal = (code: string, status = 409) => [{ code }, { status, statusText: 'test' }] as const;
const text = (code: string) => ({ key: `errors.${code}`, params: {} });

test('the view is always in the address of a list', () => {
  const sent = run(effects.loadList);
  actions.next(
    ReportsActions.loadList({
      query: { view: 'all', page: 2, pageSize: 25, status: ['waiting', 'paused'] },
    }),
  );

  const list = { items: [testReport], total: 26 };
  http.expectOne(({ urlWithParams }) => urlWithParams.startsWith('/api/reports?')).flush(list);
  expect(sent).toEqual([ReportsActions.listLoaded({ list })]);

  actions.next(ReportsActions.loadList({ query: { view: 'own', page: 1, pageSize: 25 } }));
  http.expectOne('/api/reports?view=own');
});

test('an answer that arrives after logging out is ignored', () => {
  const sent = run(effects.loadReport);
  actions.next(ReportsActions.loadReport({ id: '20' }));
  const request = http.expectOne('/api/reports/20');
  actions.next(SessionActions.ended());

  expect(request.cancelled).toBe(true);
  expect(sent).toEqual([]);
});

test.each([
  ['cancel', ReportsActions.cancel({ id: '20', comment: 'x' }), { comment: 'x' }],
  [
    'severity',
    ReportsActions.changeSeverity({ id: '20', severity: 'high', comment: null }),
    { severity: 'high', comment: null },
  ],
  [
    'category',
    ReportsActions.changeCategory({ id: '20', category: 'other', comment: null }),
    { category: 'other', comment: null },
  ],
  ['accept', ReportsActions.accept({ id: '20', comment: null }), { comment: null }],
  ['start', ReportsActions.start({ id: '20', comment: 'x' }), { comment: 'x' }],
  [
    'assign',
    ReportsActions.assign({ id: '20', janitorId: '6', currentJanitorId: '5', comment: null }),
    { janitorId: '6', currentJanitorId: '5', comment: null },
  ],
  ['finish', ReportsActions.finish({ id: '20', comment: 'x' }), { comment: 'x' }],
])('sends the change "%s"', (path, action, body) => {
  const sent = run(effects.change);
  actions.next(action);

  const request = http.expectOne({ url: `/api/reports/20/${path}`, method: 'POST' });
  expect(request.request.body).toEqual(body);
  request.flush(report);
  expect(sent).toEqual([ReportsActions.changed({ report })]);
});

test('loads who can get the job', () => {
  const sent = run(effects.loadJanitors);
  const janitors = [testAvailableJanitor];
  actions.next(ReportsActions.loadJanitors({ id: '20' }));
  http.expectOne('/api/reports/20/janitors').flush(janitors);
  expect(sent).toEqual([ReportsActions.janitorsLoaded({ janitors })]);
});

test('a report that can no longer be given to anyone is loaded again', () => {
  const sent = run(effects.loadJanitors);
  actions.next(ReportsActions.loadJanitors({ id: '20' }));
  http.expectOne('/api/reports/20/janitors').flush(...refusal('REPORT_CHANGED'));
  const failed = ReportsActions.loadJanitorsFailed({
    id: '20',
    error: text('REPORT_CHANGED'),
    outdated: true,
  });
  expect(sent).toEqual([failed]);

  const loads = run(effects.reloadOutdated);
  actions.next(failed);
  expect(loads).toEqual([ReportsActions.loadReport({ id: '20' })]);
});

test('sends the estimate', () => {
  const sent = run(effects.change);
  const estimate = { value: 2, unit: 'hours', comment: null } as const;
  actions.next(ReportsActions.setEstimate({ id: '20', ...estimate }));

  const request = http.expectOne({ url: '/api/reports/20/estimate', method: 'PUT' });
  expect(request.request.body).toEqual(estimate);
  request.flush(report);
  expect(sent).toEqual([ReportsActions.changed({ report })]);
});

test('whoever accepts too late returns to the waiting reports', () => {
  const sent = run(effects.change);
  actions.next(ReportsActions.accept({ id: '20', comment: null }));
  http.expectOne('/api/reports/20/accept').flush(...refusal('REPORT_TAKEN'));
  const taken = ReportsActions.jobTaken({ error: text('REPORT_TAKEN') });
  expect(sent).toEqual([taken]);

  const loads = run(effects.reloadOutdated);
  run(effects.leaveTaken);
  run(effects.showResult);
  actions.next(taken);
  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/jobs'], {
    queryParams: { view: 'waiting' },
    replaceUrl: true,
  });
  expect(open.mock.lastCall?.[0]).toBe('Another janitor has already taken this report.');
  expect(loads).toEqual([]);
});

test('a janitor with an active job stays on the report', () => {
  const sent = run(effects.change);
  actions.next(ReportsActions.accept({ id: '20', comment: null }));
  http.expectOne('/api/reports/20/accept').flush(...refusal('ACTIVE_JOB_EXISTS'));

  expect(sent).toEqual([
    ReportsActions.changeFailed({ id: '20', error: text('ACTIVE_JOB_EXISTS'), outdated: true }),
  ]);
});

test('a refused change loads the report again', () => {
  const sent = run(effects.change);
  actions.next(ReportsActions.cancel({ id: '20', comment: null }));
  http.expectOne('/api/reports/20/cancel').flush(...refusal('REPORT_NOT_WAITING'));

  const failure = { id: '20', error: text('REPORT_NOT_WAITING'), outdated: true };
  const failed = ReportsActions.changeFailed(failure);
  expect(sent).toEqual([failed]);

  const loads = run(effects.reloadOutdated);
  run(effects.showResult);
  actions.next(failed);
  expect(loads).toEqual([ReportsActions.loadReport({ id: '20' })]);
  expect(open.mock.lastCall?.[0]).toBe('The report is no longer waiting, so you cannot change it.');

  // Nothing is outdated when only the connection is broken.
  actions.next(ReportsActions.changeFailed({ ...failure, outdated: false }));
  expect(loads).toHaveLength(1);
});

test('a report that can no longer be edited is opened instead of the form', () => {
  const sent = run(effects.save);
  run(effects.openDetails);
  actions.next(ReportsActions.update({ id: '20', data: { title: 'x' } }));
  http
    .expectOne({ url: '/api/reports/20', method: 'PATCH' })
    .flush(...refusal('REPORT_NOT_WAITING'));

  const refused = ReportsActions.editRefused({ id: '20', error: text('REPORT_NOT_WAITING') });
  expect(sent).toEqual([refused]);
  actions.next(refused);
  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/reports', '20'], { replaceUrl: true });
});

test('requested supplies lead back to the report, also when it is too late', () => {
  const sent = run(effects.save);
  const data = { items: [{ name: 'Washer', quantity: 2, unit: null }], note: null };
  const request = ReportsActions.requestSupplies({ id: '20', data });
  const url = '/api/reports/20/supply-requests';
  actions.next(request);
  const test = http.expectOne({ url, method: 'POST' });
  expect(test.request.body).toEqual(data);
  test.flush(report);

  actions.next(request);
  http.expectOne(url).flush(...refusal('REPORT_CHANGED'));
  expect(sent).toEqual([
    ReportsActions.saved({ report }),
    ReportsActions.editRefused({ id: '20', error: text('REPORT_CHANGED') }),
  ]);
});

test('other errors stay in the form', () => {
  const sent = run(effects.save);
  const { title, category, severity, location, description } = report;
  const data = { title, category, severity, location, description };
  actions.next(ReportsActions.create({ data }));
  http
    .expectOne({ url: '/api/reports', method: 'POST' })
    .flush(...refusal('TOO_MANY_REPORTS', 429));

  expect(sent).toEqual([
    ReportsActions.saveFailed({ error: { text: text('TOO_MANY_REPORTS'), fields: [] } }),
  ]);
});

test('a saved report is opened', () => {
  run(effects.openDetails);
  run(effects.showResult);
  actions.next(ReportsActions.saved({ report }));

  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/reports', '20'], { replaceUrl: true });
  expect(open.mock.calls[0]?.[0]).toBe('The report was saved.');
});
