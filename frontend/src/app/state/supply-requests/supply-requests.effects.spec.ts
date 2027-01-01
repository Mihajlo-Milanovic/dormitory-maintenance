import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { provideMockStore } from '@ngrx/store/testing';
import { Subject, type Observable } from 'rxjs';
import { testSupplyRequestInList as request } from '../../../testing/reports';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { SupplyRequestsActions } from './supply-requests.actions';
import * as effects from './supply-requests.effects';
import { initialSupplyRequestsState } from './supply-requests.reducer';

const open = vi.fn();
const query = { page: 2, pageSize: 25 };
let http: HttpTestingController;
let actions: Subject<Action>;

beforeEach(async () => {
  vi.clearAllMocks();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideTestTranslations(),
      provideMockStore({
        initialState: { supplyRequests: { ...initialSupplyRequestsState, query } },
      }),
      { provide: MatSnackBar, useValue: { open } },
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

test('loads a page of the list', () => {
  const sent = run(effects.loadList);
  actions.next(SupplyRequestsActions.loadList({ query }));
  const list = { items: [request], total: 26 };
  http.expectOne('/api/supply-requests?page=2').flush(list);

  expect(sent).toEqual([SupplyRequestsActions.listLoaded({ list })]);
});

test.each([
  [
    'order',
    SupplyRequestsActions.order({ id: '50', expectedAt: '2027-02-01' }),
    { expectedAt: '2027-02-01' },
  ],
  ['deliver', SupplyRequestsActions.deliver({ id: '50' }), {}],
  ['reject', SupplyRequestsActions.reject({ id: '50', reason: 'x' }), { reason: 'x' }],
])('sends the change "%s"', (path, action, body) => {
  const sent = run(effects.change);
  actions.next(action);
  const test = http.expectOne({ url: `/api/supply-requests/50/${path}`, method: 'POST' });
  expect(test.request.body).toEqual(body);
  test.flush(request);

  expect(sent).toEqual([SupplyRequestsActions.changed({ request })]);
});

test('the same page is loaded again after a change or a refusal', () => {
  const failures = run(effects.change);
  actions.next(SupplyRequestsActions.deliver({ id: '50' }));
  http
    .expectOne('/api/supply-requests/50/deliver')
    .flush({ code: 'REPORT_CHANGED' }, { status: 409, statusText: 'test' });
  const error = { key: 'errors.REPORT_CHANGED', params: {} };
  const failed = SupplyRequestsActions.changeFailed({ error, outdated: true });
  expect(failures).toEqual([failed]);

  const loads = run(effects.reloadList);
  run(effects.showResult);
  actions.next(failed);
  expect(open.mock.lastCall?.[0]).toContain('The report has changed in the meantime');
  actions.next(SupplyRequestsActions.changed({ request }));
  expect(open.mock.lastCall?.[0]).toBe('The supply request was saved.');
  actions.next(SupplyRequestsActions.changeFailed({ error, outdated: false }));
  expect(loads).toEqual(Array(2).fill(SupplyRequestsActions.loadList({ query })));
});
