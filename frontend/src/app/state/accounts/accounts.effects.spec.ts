import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { Subject, type Observable } from 'rxjs';
import { provideTestTranslations } from '../../../testing/translations';
import { testAccount } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { AccountsActions } from './accounts.actions';
import * as effects from './accounts.effects';

const open = vi.fn();
const navigate = vi.fn();
const query = { page: 1, pageSize: 25 };
const result = { account: testAccount, emailSent: null };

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

test('loads the list without default values in the address', () => {
  const sent = run(effects.loadList);
  actions.next(
    AccountsActions.loadList({ query: { ...query, page: 2, search: 'ana', emailNotSent: true } }),
  );

  const list = { items: [testAccount], total: 26 };
  http.expectOne('/api/accounts?page=2&search=ana&emailNotSent=true').flush(list);
  expect(sent).toEqual([AccountsActions.listLoaded({ list })]);
});

test('only the answer to the newest query counts', () => {
  run(effects.loadList);
  actions.next(AccountsActions.loadList({ query: { ...query, search: 'a' } }));
  actions.next(AccountsActions.loadList({ query: { ...query, search: 'an' } }));

  expect(http.expectOne('/api/accounts?search=a').cancelled).toBe(true);
  expect(http.expectOne('/api/accounts?search=an').cancelled).toBe(false);
});

test('an answer that arrives after logging out is ignored', () => {
  const sent = run(effects.loadAccount);
  actions.next(AccountsActions.loadAccount({ id: '10' }));
  const request = http.expectOne('/api/accounts/10');
  actions.next(SessionActions.ended());

  expect(request.cancelled).toBe(true);
  expect(sent).toEqual([]);

  // The next login can load accounts again.
  actions.next(AccountsActions.loadAccount({ id: '10' }));
  http.expectOne('/api/accounts/10').flush(testAccount);
  expect(sent).toEqual([AccountsActions.accountLoaded({ account: testAccount })]);
});

test('errors of fields are passed to the form as plain values', () => {
  const sent = run(effects.save);
  actions.next(AccountsActions.update({ id: '10', data: { firstName: '' } }));

  const fields = [{ field: 'firstName', code: 'REQUIRED' as const }];
  http
    .expectOne({ url: '/api/accounts/10', method: 'PATCH' })
    .flush({ code: 'VALIDATION_FAILED', details: fields }, { status: 400, statusText: 'test' });
  expect(sent).toEqual([
    AccountsActions.saveFailed({
      error: { text: { key: 'errors.VALIDATION_FAILED', params: {} }, fields },
    }),
  ]);
});

test('creates, deactivates and reactivates', () => {
  const saved = run(effects.save);
  const { firstName, lastName, email } = testAccount;
  const data = { firstName, lastName, email, role: 'porter' as const };
  actions.next(AccountsActions.create({ data }));
  http.expectOne({ url: '/api/accounts', method: 'POST' }).flush(result);
  expect(saved).toEqual([AccountsActions.saved({ result })]);

  const changed = run(effects.change);
  actions.next(AccountsActions.deactivate({ id: '10' }));
  http.expectOne('/api/accounts/10/deactivate').flush(testAccount);
  actions.next(AccountsActions.reactivate({ id: '10' }));
  const reactivation = http.expectOne('/api/accounts/10/reactivate');
  expect(reactivation.request.body).toEqual({});
  reactivation.flush({ ...result, emailSent: true });
  expect(changed).toEqual([
    AccountsActions.changed({ result }),
    AccountsActions.changed({ result: { ...result, emailSent: true } }),
  ]);
});

test('sends the room of a student', () => {
  const changed = run(effects.change);
  actions.next(AccountsActions.reactivate({ id: '10', roomId: 'room' }));
  const reactivation = http.expectOne('/api/accounts/10/reactivate');
  expect(reactivation.request.body).toEqual({ roomId: 'room' });
  reactivation.flush(result);

  actions.next(AccountsActions.move({ id: '10', roomId: 'other' }));
  const move = http.expectOne('/api/accounts/10/room');
  expect(move.request.body).toEqual({ roomId: 'other' });
  move.flush(testAccount);
  expect(changed).toEqual([
    AccountsActions.changed({ result }),
    AccountsActions.changed({ result }),
  ]);
});

test('a saved account is opened instead of the form', () => {
  run(effects.openSaved);
  actions.next(AccountsActions.saved({ result }));

  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/accounts', '10'], { replaceUrl: true });
});

test.each([
  [null, 'The changes were saved.'],
  [true, 'an activation link was sent to dragan@dorm.test.'],
  [false, 'could not be sent to dragan@dorm.test.'],
])('when emailSent is %s, it says "%s"', (emailSent, text) => {
  run(effects.showResult);
  actions.next(AccountsActions.saved({ result: { ...result, emailSent } }));

  expect(open.mock.calls[0]?.[0]).toContain(text);
});

test('says why an account could not be deactivated', () => {
  run(effects.showResult);
  const error = { key: 'errors.CANNOT_DEACTIVATE_SELF', params: {} };
  actions.next(AccountsActions.changeFailed({ error }));

  expect(open.mock.calls[0]?.[0]).toBe('You cannot deactivate your own account.');
});
